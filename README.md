# Code Review Agent

An AI-powered GitHub PR reviewer that automatically posts inline code review 
comments when a pull request is opened. Built as a production-grade portfolio 
project demonstrating modern AI engineering practices.

## Demo

> Agent receives a GitHub webhook → fetches PR diff → runs static analysis → 
> calls a local LLM → posts structured inline comments back to the PR on GitHub.

![dashboard](docs/dashboard.png)

## Architecture
```
GitHub PR opened
      ↓
GitHub Webhook (HMAC validated)
      ↓
FastAPI /api/webhook/github
      ↓
Celery + Redis (async job queue)
      ↓
LangGraph Agent
  ├── Tool: fetch related files (GitHub API)
  └── Tool: run linter (Pylint)
      ↓
Ollama LLM (qwen2.5-coder:1.5b — runs locally, zero API cost)
      ↓
Structured JSON output (Pydantic validated, retry on parse failure)
      ↓
GitHub PR inline comments posted via REST API
      ↓
PostgreSQL (review stored with metrics)
      ↓
React dashboard (live stats, feedback, CSV export)
```

## Tech Stack

| Layer | Technology |
|---|---|
| Agent framework | LangGraph 0.1 |
| LLM | Ollama + qwen2.5-coder:1.5b (local, free) |
| Backend | FastAPI + Celery + Redis |
| Database | PostgreSQL + SQLAlchemy |
| Frontend | React + Recharts |
| Deployment | Docker Compose |
| Integration | GitHub Webhooks + REST API |

## Key Features

- **Agentic loop** — LangGraph stateful agent with tool calling, not a single LLM call
- **Retry logic** — JSON parse failures trigger automatic re-prompting with correction hints
- **Rate limiting** — Redis-based per-repo rate limiter prevents review spam
- **Three review personas** — Mentor, Strict, Security — each with different prompting
- **Helpfulness scoring** — 👍/👎 feedback loop tracks review quality over time
- **CSV export** — full review history exportable for external analysis
- **Input validation** — Pydantic validators on all API inputs including PR number bounds
- **Structured logging** — structlog JSON output with per-request context
- **Webhook security** — HMAC-SHA256 signature validation on all GitHub events

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 20+
- Docker Desktop
- Ollama ([download](https://ollama.com))

### Setup
```bash
# 1. Clone
git clone https://github.com/ByteEmpire/code-review-agent.git
cd code-review-agent

# 2. Configure
cp backend/.env.example backend/.env
# Edit backend/.env — add GITHUB_TOKEN and GITHUB_WEBHOOK_SECRET

# 3. Pull the LLM
ollama pull qwen2.5-coder:1.5b

# 4. Start infrastructure
docker compose -f docker-compose.dev.yml up -d

# 5. Start backend (two terminals)
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# In a second terminal
celery -A app.core.celery_app worker --loglevel=info -Q reviews --pool=solo

# 6. Start frontend
cd frontend
npm install
npm run dev

# 7. Expose webhook
ngrok http 8000
```

### Connect to GitHub

1. Create a repo on GitHub
2. Go to Settings → Webhooks → Add webhook
3. Set Payload URL to `https://your-ngrok-url/api/webhook/github`
4. Content type: `application/json`
5. Secret: same value as `GITHUB_WEBHOOK_SECRET` in `.env`
6. Select only **Pull requests** events

Open a PR on the connected repo — the agent reviews it automatically within 60 seconds.

## API Reference

| Endpoint | Method | Description |
|---|---|---|
| `/api/webhook/github` | POST | GitHub webhook receiver |
| `/api/reviews` | GET | List all reviews (filterable) |
| `/api/reviews/{id}` | GET | Review detail with full output |
| `/api/reviews/trigger` | POST | Manually trigger a review |
| `/api/reviews/export/csv` | GET | Export reviews as CSV |
| `/api/reviews/{id}/feedback` | POST | Submit helpfulness feedback |
| `/api/helpfulness` | GET | Helpfulness score and stats |
| `/api/stats` | GET | Aggregate review statistics |
| `/api/health/services` | GET | Service health check |

## Review Personas

| Persona | Focus |
|---|---|
| **Mentor** | Educational, explains why, encourages good patterns |
| **Strict** | Thorough, flags everything, no sugarcoating |
| **Security** | AppSec focused, highlights attack vectors only |

## Project Structure
```
code-review-agent/
├── backend/
│   ├── app/
│   │   ├── agent/          # LangGraph agent + prompts
│   │   ├── api/            # FastAPI routes
│   │   ├── core/           # Config, DB, Celery, logging
│   │   ├── models/         # SQLAlchemy models
│   │   ├── tasks/          # Celery tasks
│   │   └── tools/          # GitHub API + linter tools
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── components/     # StatusBadge, StatCard, FeedbackWidget
│       └── pages/          # Dashboard, ReviewDetail, Helpfulness
└── docker-compose.dev.yml
```

## What I'd Add Next

- Email/Slack notifications when critical issues are found
- Per-author analytics showing which developers get the most warnings over time
- Webhook delivery log with raw event inspection
- Fine-tuned model on accepted/rejected review comments