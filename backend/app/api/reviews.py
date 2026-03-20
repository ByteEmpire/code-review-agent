from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
from typing import Optional
from pydantic import BaseModel
import csv
import io

from app.core.database import get_db
from app.core.logging import get_logger
from app.models.review import PullRequestReview, ReviewStatus, ReviewPersona
from app.core.rate_limiter import clear_rate_limit

router = APIRouter()
logger = get_logger(__name__)


# ── Response schemas ──────────────────────────────────────────────────────────

class ReviewSummary(BaseModel):
    id: int
    pr_id: int
    repo_full_name: str
    pr_url: str
    pr_title: Optional[str]
    pr_author: Optional[str]
    status: str
    persona: str
    lines_changed: int
    files_changed: int
    critical_count: int
    warning_count: int
    suggestion_count: int
    latency_ms: int
    created_at: Optional[str]

    class Config:
        from_attributes = True


class ReviewDetail(ReviewSummary):
    review_output: Optional[dict]
    error_message: Optional[str]
    llm_tokens_estimated: int


class StatsResponse(BaseModel):
    total_reviews: int
    completed: int
    failed: int
    skipped: int
    avg_latency_ms: float
    total_critical: int
    total_warnings: int
    total_suggestions: int
    reviews_by_repo: list[dict]


class TriggerPayload(BaseModel):
    repo_full_name: str
    pr_number: int
    persona: str = "mentor"

    @classmethod
    def validate_inputs(cls, repo_full_name: str, pr_number: int, persona: str):
        errors = []

        # PR number must be positive
        if pr_number <= 0:
            errors.append(f"pr_number must be a positive integer, got {pr_number}")

        # repo must be in owner/repo format
        parts = repo_full_name.strip().split("/")
        if len(parts) != 2 or not parts[0] or not parts[1]:
            errors.append(f"repo_full_name must be in 'owner/repo' format, got '{repo_full_name}'")

        # persona must be valid
        valid_personas = [p.value for p in ReviewPersona]
        if persona not in valid_personas:
            errors.append(f"persona must be one of {valid_personas}, got '{persona}'")

        return errors


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.get("/reviews", response_model=list[ReviewSummary])
def list_reviews(
    db: Session = Depends(get_db),
    repo: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    query = db.query(PullRequestReview).order_by(desc(PullRequestReview.created_at))
    if repo:
        query = query.filter(PullRequestReview.repo_full_name == repo)
    if status:
        query = query.filter(PullRequestReview.status == status)
    reviews = query.offset(offset).limit(limit).all()
    return [
        ReviewSummary(
            **{
                **r.__dict__,
                "status": r.status.value,
                "persona": r.persona.value,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
        )
        for r in reviews
    ]


@router.get("/reviews/export/csv")
def export_reviews_csv(
    db: Session = Depends(get_db),
    repo: Optional[str] = Query(None, description="Filter by repo"),
    status: Optional[str] = Query(None, description="Filter by status"),
):
    """Export all reviews as a downloadable CSV file."""
    query = db.query(PullRequestReview).order_by(desc(PullRequestReview.created_at))
    if repo:
        query = query.filter(PullRequestReview.repo_full_name == repo)
    if status:
        query = query.filter(PullRequestReview.status == status)
    reviews = query.limit(5000).all()

    output = io.StringIO()
    writer = csv.writer(output)

    # Header row
    writer.writerow([
        "review_id", "pr_id", "repo", "pr_title", "pr_author",
        "status", "persona", "base_branch", "head_branch",
        "files_changed", "lines_changed",
        "critical", "warning", "suggestion",
        "latency_ms", "tokens_estimated", "created_at", "pr_url",
    ])

    for r in reviews:
        writer.writerow([
            r.id, r.pr_id, r.repo_full_name, r.pr_title or "", r.pr_author or "",
            r.status.value, r.persona.value,
            r.base_branch or "", r.head_branch or "",
            r.files_changed, r.lines_changed,
            r.critical_count, r.warning_count, r.suggestion_count,
            r.latency_ms, r.llm_tokens_estimated,
            r.created_at.isoformat() if r.created_at else "",
            r.pr_url,
        ])

    output.seek(0)
    filename = "reviews_export.csv"

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


@router.get("/reviews/{review_id}", response_model=ReviewDetail)
def get_review(review_id: int, db: Session = Depends(get_db)):
    if review_id <= 0:
        raise HTTPException(status_code=400, detail="review_id must be a positive integer")
    r = db.query(PullRequestReview).filter_by(id=review_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Review not found")
    return ReviewDetail(
        **{
            **r.__dict__,
            "status": r.status.value,
            "persona": r.persona.value,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
    )


@router.get("/stats", response_model=StatsResponse)
def get_stats(db: Session = Depends(get_db)):
    total = db.query(func.count(PullRequestReview.id)).scalar() or 0
    completed = db.query(func.count(PullRequestReview.id)).filter_by(status=ReviewStatus.COMPLETED).scalar() or 0
    failed = db.query(func.count(PullRequestReview.id)).filter_by(status=ReviewStatus.FAILED).scalar() or 0
    skipped = db.query(func.count(PullRequestReview.id)).filter_by(status=ReviewStatus.SKIPPED).scalar() or 0
    avg_latency = db.query(func.avg(PullRequestReview.latency_ms)).filter_by(status=ReviewStatus.COMPLETED).scalar() or 0
    total_critical = db.query(func.sum(PullRequestReview.critical_count)).scalar() or 0
    total_warnings = db.query(func.sum(PullRequestReview.warning_count)).scalar() or 0
    total_suggestions = db.query(func.sum(PullRequestReview.suggestion_count)).scalar() or 0
    by_repo = (
        db.query(PullRequestReview.repo_full_name, func.count(PullRequestReview.id).label("count"))
        .group_by(PullRequestReview.repo_full_name)
        .order_by(desc("count"))
        .limit(10)
        .all()
    )
    return StatsResponse(
        total_reviews=total, completed=completed, failed=failed, skipped=skipped,
        avg_latency_ms=round(float(avg_latency), 1),
        total_critical=total_critical, total_warnings=total_warnings,
        total_suggestions=total_suggestions,
        reviews_by_repo=[{"repo": r, "count": c} for r, c in by_repo],
    )


@router.delete("/reviews/{review_id}/rate-limit")
def clear_review_rate_limit(review_id: int, db: Session = Depends(get_db)):
    if review_id <= 0:
        raise HTTPException(status_code=400, detail="review_id must be a positive integer")
    r = db.query(PullRequestReview).filter_by(id=review_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Review not found")
    clear_rate_limit(r.repo_full_name, r.pr_id)
    return {"status": "cleared", "repo": r.repo_full_name, "pr": r.pr_id}


@router.post("/reviews/trigger")
def trigger_manual_review(
    repo_full_name: str = Query(...),
    pr_number: int = Query(...),
    persona: str = Query("mentor"),
    db: Session = Depends(get_db),
):
    # Validate all inputs together
    errors = TriggerPayload.validate_inputs(repo_full_name, pr_number, persona)
    if errors:
        raise HTTPException(
            status_code=422,
            detail={
                "message": "Validation failed",
                "errors": errors,
            },
        )

    review_record = PullRequestReview(
        pr_id=pr_number,
        repo_full_name=repo_full_name,
        pr_url=f"https://github.com/{repo_full_name}/pull/{pr_number}",
        status=ReviewStatus.PENDING,
        persona=ReviewPersona(persona),
    )
    db.add(review_record)
    db.commit()
    db.refresh(review_record)

    from app.tasks.review_task import run_pr_review
    run_pr_review.apply_async(
        kwargs={
            "review_db_id": review_record.id,
            "repo_full_name": repo_full_name,
            "pr_number": pr_number,
            "persona": persona,
        },
        queue="reviews",
    )

    logger.info("manual_review_triggered", repo=repo_full_name, pr=pr_number, persona=persona)
    return {"status": "queued", "review_id": review_record.id}