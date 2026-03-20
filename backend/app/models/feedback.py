from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from sqlalchemy.sql import func
from app.models.review import Base


class ReviewFeedback(Base):
    __tablename__ = "review_feedback"

    id = Column(Integer, primary_key=True, autoincrement=True)
    review_id = Column(Integer, ForeignKey("pull_request_reviews.id", ondelete="CASCADE"), nullable=False, index=True)
    vote = Column(String(4), nullable=False)  # "up" or "down"
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    def __repr__(self):
        return f"<ReviewFeedback review={self.review_id} vote={self.vote}>"