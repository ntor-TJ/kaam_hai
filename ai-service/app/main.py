"""
Kaam Hai AI service (FastAPI). Home for the cost/material estimator and, later,
job/worker recommendations (rules + embeddings). Called by the Node API over
HTTP via AI_SERVICE_URL.

Run: uvicorn app.main:app --host 0.0.0.0 --port 8000
"""
from __future__ import annotations

from typing import Literal, Optional

from fastapi import FastAPI
from pydantic import BaseModel, Field

from .estimator import estimate

app = FastAPI(title="Kaam Hai AI", version="0.1.0")


class EstimateInput(BaseModel):
    builtUpAreaSqft: int = Field(..., ge=1)
    floors: int = Field(1, ge=1)
    finishGrade: Literal["basic", "standard", "premium"] = "standard"


@app.get("/healthz")
def healthz() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/estimate")
def post_estimate(body: EstimateInput) -> dict:
    return estimate(body.builtUpAreaSqft, body.floors, body.finishGrade)


# --- Recommendations (v1 placeholder) --------------------------------------
class RecommendInput(BaseModel):
    workerId: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None


@app.post("/recommend/jobs")
def recommend_jobs(body: RecommendInput) -> dict:
    # TODO: rules + embeddings ranking. Node currently does geo/rating ranking.
    return {"items": [], "note": "recommendation engine not yet implemented"}
