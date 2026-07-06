"""
Construction cost & material estimator for Hyderabad (2024-25 thumb rules).

Pure functions — no ML — so the Node backend can mirror the same formula as a
dev fallback. This module is the source of truth; keep the two in sync.
"""
from __future__ import annotations

import math
from typing import Literal, TypedDict

FinishGrade = Literal["basic", "standard", "premium"]

# ₹ per sqft of built-up area (turnkey civil), Hyderabad.
COST_PER_SQFT: dict[str, int] = {"basic": 1600, "standard": 1900, "premium": 2500}

# Material thumb rules per sqft for an RCC-framed residential structure.
CEMENT_BAGS_PER_SQFT = 0.4
STEEL_KG_PER_SQFT = 4.0
SAND_CFT_PER_SQFT = 1.8
AGGREGATE_CFT_PER_SQFT = 1.35
BRICKS_PER_SQFT = 8


class Materials(TypedDict):
    cementBags: int
    steelKg: int
    sandCft: int
    aggregateCft: int
    bricks: int


class Crew(TypedDict):
    mason: int
    helper: int
    supervisor: int


class Estimate(TypedDict):
    totalAreaSqft: int
    costPerSqft: int
    estimatedCost: int
    budgetLow: int
    budgetHigh: int
    timelineDays: int
    materials: Materials
    crew: Crew
    source: str


def estimate(
    built_up_area_sqft: int,
    floors: int = 1,
    finish_grade: FinishGrade = "standard",
) -> Estimate:
    area = max(1, built_up_area_sqft) * max(1, floors)
    cost_per_sqft = COST_PER_SQFT.get(finish_grade, COST_PER_SQFT["standard"])
    estimated = area * cost_per_sqft

    materials: Materials = {
        "cementBags": math.ceil(area * CEMENT_BAGS_PER_SQFT),
        "steelKg": math.ceil(area * STEEL_KG_PER_SQFT),
        "sandCft": math.ceil(area * SAND_CFT_PER_SQFT),
        "aggregateCft": math.ceil(area * AGGREGATE_CFT_PER_SQFT),
        "bricks": math.ceil(area * BRICKS_PER_SQFT),
    }

    mason = max(2, math.ceil(area / 2000))
    crew: Crew = {"mason": mason, "helper": mason * 2, "supervisor": max(1, math.ceil(mason / 4))}

    timeline_days = math.ceil(area / 15) + 30  # + mobilization

    return {
        "totalAreaSqft": area,
        "costPerSqft": cost_per_sqft,
        "estimatedCost": estimated,
        "budgetLow": round(estimated * 0.88),
        "budgetHigh": round(estimated * 1.12),
        "timelineDays": timeline_days,
        "materials": materials,
        "crew": crew,
        "source": "ai-service",
    }
