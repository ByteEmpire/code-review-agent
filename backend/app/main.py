from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.core.config import get_settings
from app.core.database import create_tables
from app.core.logging import configure_logging, get_logger
from app.api.webhook import router as webhook_router
from app.api.reviews import router as reviews_router
from app.api.settings_api import router as settings_router

from app.api.feedback import router as feedback_router
from app.models.feedback import ReviewFeedback

settings = get_settings()
configure_logging(settings.APP_ENV)
logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("startup", env=settings.APP_ENV, model=settings.OLLAMA_MODEL)
    create_tables()
    yield
    logger.info("shutdown")


app = FastAPI(
    title="Code Review Agent",
    description="AI-powered GitHub PR reviewer using LangGraph + Ollama",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(webhook_router, prefix="/api", tags=["Webhook"])
app.include_router(reviews_router, prefix="/api", tags=["Reviews"])
app.include_router(settings_router, prefix="/api", tags=["Settings"])
app.include_router(feedback_router, prefix="/api", tags=["Feedback"])


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "env": settings.APP_ENV,
        "model": settings.OLLAMA_MODEL,
    }