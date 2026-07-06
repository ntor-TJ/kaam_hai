# Kaam Hai — AI service (FastAPI)

The Python home for AI features (per the architecture: Node core + Python AI,
called over HTTP). Today it serves the **cost/material estimator**; next is
job/worker recommendations (rules + embeddings).

## Run
```bash
cd ai-service
python -m venv .venv && source .venv/bin/activate   # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Endpoints
- `GET /healthz`
- `POST /estimate` — `{ builtUpAreaSqft, floors?, finishGrade? }` → cost/material/crew/timeline
- `POST /recommend/jobs` — placeholder

## Wiring
The Node API calls this service when `AI_SERVICE_URL` is set (e.g.
`AI_SERVICE_URL=http://localhost:8000`). Without it, Node computes an identical
estimate locally (`backend/api-server/src/modules/projects/estimator.ts`) so dev
and the e2e harness run without Python. Keep the two formulas in sync.
