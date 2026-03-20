from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
import redis as redis_client

from app.core.config import get_settings
from app.core.database import get_db
from app.core.logging import get_logger

router = APIRouter()
logger = get_logger(__name__)
settings = get_settings()


class ReviewSettings(BaseModel):
    default_persona: str = "mentor"
    min_changed_lines: int = 5
    rate_limit_seconds: int = 600
    max_diff_lines: int = 800


@router.get("/settings")
def get_review_settings():
    return ReviewSettings(
        default_persona="mentor",
        min_changed_lines=settings.MIN_CHANGED_LINES,
        rate_limit_seconds=settings.RATE_LIMIT_SECONDS,
        max_diff_lines=settings.MAX_DIFF_LINES,
    )


@router.get("/health/services")
def check_services():
    """Check health of all dependent services."""
    results = {}

    # Check Redis
    try:
        r = redis_client.Redis.from_url(settings.REDIS_URL, decode_responses=True)
        r.ping()
        results["redis"] = "ok"
    except Exception as e:
        results["redis"] = f"error: {str(e)}"

    # Check Ollama
    try:
        import httpx
        resp = httpx.get(f"{settings.OLLAMA_BASE_URL}/api/tags", timeout=5)
        models = [m["name"] for m in resp.json().get("models", [])]
        results["ollama"] = "ok"
        results["ollama_models"] = models
    except Exception as e:
        results["ollama"] = f"error: {str(e)}"

    # Check DB
    try:
        db_gen = get_db()
        db = next(db_gen)
        db.execute(__import__("sqlalchemy").text("SELECT 1"))
        results["database"] = "ok"
        try:
            next(db_gen)
        except StopIteration:
            pass
    except Exception as e:
        results["database"] = f"error: {str(e)}"

    all_ok = all(v == "ok" for k, v in results.items() if k != "ollama_models")
    return {"status": "ok" if all_ok else "degraded", "services": results}