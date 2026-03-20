from celery import Celery
from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "code_review_agent",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.tasks.review_task"],
)

celery_app.conf.update(
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_routes={
        "app.tasks.review_task.run_pr_review": {"queue": "reviews"},
    },
    task_annotations={
        "app.tasks.review_task.run_pr_review": {
            "max_retries": 3,
            "default_retry_delay": 10,
        }
    },
)