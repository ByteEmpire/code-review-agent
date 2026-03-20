import hashlib
import hmac
from fastapi import APIRouter, Request, HTTPException, Header, Depends
from sqlalchemy.orm import Session
from typing import Optional

from app.core.config import get_settings
from app.core.database import get_db
from app.core.logging import get_logger
from app.core.rate_limiter import is_rate_limited
from app.models.review import PullRequestReview, ReviewStatus, ReviewPersona
from app.tasks.review_task import run_pr_review

router = APIRouter()
logger = get_logger(__name__)
settings = get_settings()


def _verify_github_signature(payload_body: bytes, signature_header: Optional[str]) -> bool:
    """Validate HMAC-SHA256 signature from GitHub."""
    if not settings.GITHUB_WEBHOOK_SECRET:
        logger.warning("webhook_secret_not_set_skipping_validation")
        return True
    if not signature_header or not signature_header.startswith("sha256="):
        return False
    expected = hmac.new(
        settings.GITHUB_WEBHOOK_SECRET.encode(),
        payload_body,
        hashlib.sha256,
    ).hexdigest()
    received = signature_header[len("sha256="):]
    return hmac.compare_digest(expected, received)


@router.post("/webhook/github")
async def github_webhook(
    request: Request,
    db: Session = Depends(get_db),
    x_github_event: Optional[str] = Header(None),
    x_hub_signature_256: Optional[str] = Header(None),
):
    payload_body = await request.body()

    if not _verify_github_signature(payload_body, x_hub_signature_256):
        logger.warning("invalid_webhook_signature")
        raise HTTPException(status_code=401, detail="Invalid signature")

    if x_github_event != "pull_request":
        return {"status": "ignored", "event": x_github_event}

    payload = await request.json()
    action = payload.get("action", "")

    if action not in ("opened", "synchronize", "reopened"):
        return {"status": "ignored", "action": action}

    pr = payload.get("pull_request", {})
    repo = payload.get("repository", {})

    pr_number = pr.get("number")
    repo_full_name = repo.get("full_name")
    pr_url = pr.get("html_url", "")
    pr_title = pr.get("title", "")

    if not pr_number or not repo_full_name:
        raise HTTPException(status_code=400, detail="Missing PR data in payload")

    if is_rate_limited(repo_full_name, pr_number):
        return {
            "status": "rate_limited",
            "message": f"Already reviewed {repo_full_name}#{pr_number} recently",
        }

    # Persist a record immediately so we can track it
    review_record = PullRequestReview(
        pr_id=pr_number,
        repo_full_name=repo_full_name,
        pr_url=pr_url,
        pr_title=pr_title,
        status=ReviewStatus.PENDING,
        persona=ReviewPersona.MENTOR,
    )
    db.add(review_record)
    db.commit()
    db.refresh(review_record)

    logger.info(
        "webhook_received",
        repo=repo_full_name,
        pr=pr_number,
        action=action,
        record_id=review_record.id,
    )

    # Dispatch to Celery — non-blocking
    run_pr_review.apply_async(
        kwargs={
            "review_db_id": review_record.id,
            "repo_full_name": repo_full_name,
            "pr_number": pr_number,
            "persona": "mentor",
        },
        queue="reviews",
    )

    return {
        "status": "queued",
        "review_id": review_record.id,
        "repo": repo_full_name,
        "pr": pr_number,
    }