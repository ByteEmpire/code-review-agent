import asyncio
import time
from celery import shared_task
from celery.utils.log import get_task_logger

from app.core.celery_app import celery_app
from app.core.database import get_db_context
from app.core.config import get_settings
from app.models.review import PullRequestReview, ReviewStatus, ReviewPersona
from app.tools.github_tools import (
    fetch_pr_diff,
    fetch_pr_files,
    get_pr_details,
    post_pr_review,
)
from app.tools.linter_tools import lint_diff
from app.agent.reviewer import run_review

logger = get_task_logger(__name__)
settings = get_settings()


def _build_github_comments(issues: list[dict]) -> list[dict]:
    """Convert agent issues to GitHub review comment format."""
    severity_emoji = {
        "critical": "🔴",
        "warning": "🟡",
        "suggestion": "🔵",
    }
    comments = []
    for issue in issues:
        emoji = severity_emoji.get(issue["severity"], "🔵")
        body = (
            f"{emoji} **{issue['title']}** `[{issue['severity'].upper()}]`\n\n"
            f"{issue['body']}"
        )
        comments.append({
            "path": issue["filename"],
            "line": issue["line"],
            "body": body,
        })
    return comments


def _build_summary(review: dict, persona: ReviewPersona) -> str:
    counts = {"critical": 0, "warning": 0, "suggestion": 0}
    for issue in review.get("issues", []):
        sev = issue.get("severity", "suggestion")
        counts[sev] = counts.get(sev, 0) + 1

    positives = review.get("positives", [])
    pos_section = ""
    if positives:
        pos_section = "\n\n### What looks good\n" + "\n".join(f"- {p}" for p in positives)

    return (
        f"## AI Code Review — `{persona.value.title()}` mode\n\n"
        f"{review.get('summary', '')}\n\n"
        f"### Summary\n"
        f"| Severity | Count |\n|---|---|\n"
        f"| 🔴 Critical | {counts['critical']} |\n"
        f"| 🟡 Warning | {counts['warning']} |\n"
        f"| 🔵 Suggestion | {counts['suggestion']} |"
        f"{pos_section}\n\n"
        f"---\n*Reviewed by [Code Review Agent](https://github.com) · "
        f"Powered by Ollama + CodeLlama*"
    )


@celery_app.task(bind=True, name="app.tasks.review_task.run_pr_review")
def run_pr_review(
    self,
    review_db_id: int,
    repo_full_name: str,
    pr_number: int,
    persona: str = "mentor",
):
    logger.info(f"Starting review task for {repo_full_name}#{pr_number}")
    start_time = time.time()

    with get_db_context() as db:
        record = db.query(PullRequestReview).filter_by(id=review_db_id).first()
        if not record:
            logger.error(f"Review record {review_db_id} not found")
            return
        record.status = ReviewStatus.IN_PROGRESS
        db.commit()

    try:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)

        pr_details = loop.run_until_complete(get_pr_details(repo_full_name, pr_number))
        diff = loop.run_until_complete(fetch_pr_diff(repo_full_name, pr_number))
        changed_files = loop.run_until_complete(fetch_pr_files(repo_full_name, pr_number))

        if not diff:
            with get_db_context() as db:
                record = db.query(PullRequestReview).filter_by(id=review_db_id).first()
                record.status = ReviewStatus.FAILED
                record.error_message = "Could not fetch PR diff"
            return

        lines_changed = sum(
            f.get("additions", 0) + f.get("deletions", 0) for f in changed_files
        )

        if lines_changed < settings.MIN_CHANGED_LINES:
            with get_db_context() as db:
                record = db.query(PullRequestReview).filter_by(id=review_db_id).first()
                record.status = ReviewStatus.SKIPPED
                record.error_message = f"Too few changes ({lines_changed} lines)"
            logger.info(f"Skipping review — only {lines_changed} lines changed")
            return

        linter_findings = lint_diff(diff, changed_files)
        persona_enum = ReviewPersona(persona)
        pr_title = pr_details.get("title", "") if pr_details else ""
        commit_sha = pr_details.get("head", {}).get("sha", "") if pr_details else ""

        review_output = run_review(
            diff=diff,
            linter_findings=linter_findings,
            persona=persona_enum,
            pr_title=pr_title,
        )

        if not review_output:
            with get_db_context() as db:
                record = db.query(PullRequestReview).filter_by(id=review_db_id).first()
                record.status = ReviewStatus.FAILED
                record.error_message = "LLM review failed after retries"
            return

        github_comments = _build_github_comments(review_output.get("issues", []))
        summary = _build_summary(review_output, persona_enum)

        if commit_sha:
            loop.run_until_complete(
                post_pr_review(
                    repo_full_name=repo_full_name,
                    pr_number=pr_number,
                    commit_sha=commit_sha,
                    comments=github_comments,
                    summary=summary,
                )
            )

        meta = review_output.get("_meta", {})
        latency_ms = int((time.time() - start_time) * 1000)

        critical = sum(1 for i in review_output["issues"] if i["severity"] == "critical")
        warning = sum(1 for i in review_output["issues"] if i["severity"] == "warning")
        suggestion = sum(1 for i in review_output["issues"] if i["severity"] == "suggestion")

        with get_db_context() as db:
            record = db.query(PullRequestReview).filter_by(id=review_db_id).first()
            record.status = ReviewStatus.COMPLETED
            record.raw_diff = diff[:10000]
            record.review_output = review_output
            record.lines_changed = lines_changed
            record.files_changed = len(changed_files)
            record.critical_count = critical
            record.warning_count = warning
            record.suggestion_count = suggestion
            record.llm_tokens_estimated = meta.get("tokens_estimated", 0)
            record.latency_ms = latency_ms
            record.pr_title = pr_title
            record.pr_author = pr_details.get("user", {}).get("login", "") if pr_details else ""
            record.base_branch = pr_details.get("base", {}).get("ref", "") if pr_details else ""
            record.head_branch = pr_details.get("head", {}).get("ref", "") if pr_details else ""

        logger.info(f"Review complete for {repo_full_name}#{pr_number} in {latency_ms}ms")
        loop.close()

    except Exception as exc:
        logger.error(f"Review task failed: {exc}", exc_info=True)
        with get_db_context() as db:
            record = db.query(PullRequestReview).filter_by(id=review_db_id).first()
            if record:
                record.status = ReviewStatus.FAILED
                record.error_message = str(exc)[:500]
        raise self.retry(exc=exc, countdown=2 ** self.request.retries)