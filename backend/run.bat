@echo off
echo Starting FastAPI...
start cmd /k "cd backend && venv\Scripts\activate && uvicorn app.main:app --reload --host 0.0.0.0 --port 8000"

echo Starting Celery worker...
start cmd /k "cd backend && venv\Scripts\activate && celery -A app.core.celery_app worker --loglevel=info -Q reviews --pool=solo"

echo All services started.