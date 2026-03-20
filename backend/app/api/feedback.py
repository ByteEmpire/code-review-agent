from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, case
from pydantic import BaseModel, field_validator
from typing import Optional

from app.core.database import get_db
from app.core.logging import get_logger
from app.models.review import PullRequestReview
from app.models.feedback import ReviewFeedback

router = APIRouter()
logger = get_logger(__name__)


class FeedbackPayload(BaseModel):
    vote: str
    comment: Optional[str] = None

    @field_validator("vote")
    @classmethod
    def vote_must_be_valid(cls, v):
        if v not in ("up", "down"):
            raise ValueError("vote must be 'up' or 'down'")
        return v


class FeedbackResponse(BaseModel):
    id: int
    review_id: int
    vote: str
    comment: Optional[str]
    created_at: Optional[str]

    class Config:
        from_attributes = True


@router.post("/reviews/{review_id}/feedback", response_model=FeedbackResponse)
def submit_feedback(
    review_id: int,
    payload: FeedbackPayload,
    db: Session = Depends(get_db),
):
    review = db.query(PullRequestReview).filter_by(id=review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")

    db.query(ReviewFeedback).filter_by(review_id=review_id).delete()

    feedback = ReviewFeedback(
        review_id=review_id,
        vote=payload.vote,
        comment=payload.comment,
    )
    db.add(feedback)
    db.commit()
    db.refresh(feedback)

    logger.info("feedback_submitted", review_id=review_id, vote=payload.vote)

    return FeedbackResponse(
        id=feedback.id,
        review_id=feedback.review_id,
        vote=feedback.vote,
        comment=feedback.comment,
        created_at=feedback.created_at.isoformat() if feedback.created_at else None,
    )


@router.get("/reviews/{review_id}/feedback")
def get_feedback(review_id: int, db: Session = Depends(get_db)):
    feedback = db.query(ReviewFeedback).filter_by(review_id=review_id).first()
    if not feedback:
        return {"vote": None, "comment": None}
    return {
        "vote": feedback.vote,
        "comment": feedback.comment,
        "created_at": feedback.created_at.isoformat() if feedback.created_at else None,
    }


@router.get("/helpfulness")
def get_helpfulness_stats(db: Session = Depends(get_db)):
    total    = db.query(func.count(ReviewFeedback.id)).scalar() or 0
    upvotes  = db.query(func.count(ReviewFeedback.id)).filter_by(vote="up").scalar()   or 0
    downvotes= db.query(func.count(ReviewFeedback.id)).filter_by(vote="down").scalar() or 0
    score    = round((upvotes / total) * 100, 1) if total > 0 else None

    by_repo = (
        db.query(
            PullRequestReview.repo_full_name,
            func.count(ReviewFeedback.id).label("total"),
            func.sum(
                case((ReviewFeedback.vote == "up", 1), else_=0)
            ).label("ups"),
        )
        .join(ReviewFeedback, ReviewFeedback.review_id == PullRequestReview.id)
        .group_by(PullRequestReview.repo_full_name)
        .all()
    )

    recent = (
        db.query(ReviewFeedback, PullRequestReview)
        .join(PullRequestReview, ReviewFeedback.review_id == PullRequestReview.id)
        .filter(ReviewFeedback.comment.isnot(None))
        .order_by(ReviewFeedback.created_at.desc())
        .limit(5)
        .all()
    )

    return {
        "total_feedback": total,
        "upvotes": upvotes,
        "downvotes": downvotes,
        "helpfulness_score": score,
        "by_repo": [
            {
                "repo": r,
                "total": t,
                "ups": u or 0,
                "score": round(((u or 0) / t) * 100, 1) if t > 0 else 0,
            }
            for r, t, u in by_repo
        ],
        "recent_comments": [
            {
                "review_id": pr.id,
                "repo": pr.repo_full_name,
                "pr_id": pr.pr_id,
                "vote": fb.vote,
                "comment": fb.comment,
            }
            for fb, pr in recent
        ],
    }