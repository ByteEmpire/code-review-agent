from sqlalchemy import Column, String, Integer, DateTime, Text, JSON, Enum
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.sql import func
import enum


class Base(DeclarativeBase):
    pass


class ReviewStatus(str, enum.Enum):
    PENDING = "pending"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    FAILED = "failed"
    SKIPPED = "skipped"


class ReviewPersona(str, enum.Enum):
    STRICT = "strict"
    MENTOR = "mentor"
    SECURITY = "security"


class PullRequestReview(Base):
    __tablename__ = "pull_request_reviews"

    id = Column(Integer, primary_key=True, autoincrement=True)
    pr_id = Column(Integer, nullable=False, index=True)
    repo_full_name = Column(String(255), nullable=False, index=True)
    pr_url = Column(String(512), nullable=False)
    pr_title = Column(String(512), nullable=True)
    pr_author = Column(String(128), nullable=True)
    base_branch = Column(String(128), nullable=True)
    head_branch = Column(String(128), nullable=True)

    status = Column(Enum(ReviewStatus), default=ReviewStatus.PENDING, nullable=False)
    persona = Column(Enum(ReviewPersona), default=ReviewPersona.MENTOR, nullable=False)

    # Metrics
    lines_changed = Column(Integer, default=0)
    files_changed = Column(Integer, default=0)
    critical_count = Column(Integer, default=0)
    warning_count = Column(Integer, default=0)
    suggestion_count = Column(Integer, default=0)
    llm_tokens_estimated = Column(Integer, default=0)
    latency_ms = Column(Integer, default=0)

    # Raw data
    raw_diff = Column(Text, nullable=True)
    review_output = Column(JSON, nullable=True)
    error_message = Column(Text, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    def __repr__(self):
        return f"<PullRequestReview pr={self.repo_full_name}#{self.pr_id} status={self.status}>"