import { logger } from "../../lib/logger";

export type FinishGrade = "basic" | "standard" | "premium";

const COST_PER_SQFT: Record<FinishGrade, number> = {
  basic: 1600,
  standard: 1900,
  premium: 2500,
};

export interface Estimate {
  totalAreaSqft: number;
  costPerSqft: number;
  estimatedCost: number;
  budgetLow: number;
  budgetHigh: number;
  timelineDays: number;
  materials: {
    cementBags: number;
    steelKg: number;
    sandCft: number;
    aggregateCft: number;
    bricks: number;
  };
  crew: { mason: number; helper: number; supervisor: number };
  source: string;
}

export interface EstimateInput {
  builtUpAreaSqft: number;
  floors?: number;
  finishGrade?: FinishGrade;
}

/**
 * Local port of the Python estimator (Hyderabad thumb rules). Keep in sync with
 * ai-service/app/estimator.py — that service is the source of truth in prod.
 */
export function estimateLocal(input: EstimateInput): Estimate {
  const area = Math.max(1, input.builtUpAreaSqft) * Math.max(1, input.floors ?? 1);
  const grade = input.finishGrade ?? "standard";
  const costPerSqft = COST_PER_SQFT[grade] ?? COST_PER_SQFT.standard;
  const estimatedCost = area * costPerSqft;
  const mason = Math.max(2, Math.ceil(area / 2000));
  return {
    totalAreaSqft: area,
    costPerSqft,
    estimatedCost,
    budgetLow: Math.round(estimatedCost * 0.88),
    budgetHigh: Math.round(estimatedCost * 1.12),
    timelineDays: Math.ceil(area / 15) + 30,
    materials: {
      cementBags: Math.ceil(area * 0.4),
      steelKg: Math.ceil(area * 4.0),
      sandCft: Math.ceil(area * 1.8),
      aggregateCft: Math.ceil(area * 1.35),
      bricks: Math.ceil(area * 8),
    },
    crew: { mason, helper: mason * 2, supervisor: Math.max(1, Math.ceil(mason / 4)) },
    source: "node-local",
  };
}

/** Use the Python AI service when configured; otherwise compute locally. */
export async function estimate(input: EstimateInput): Promise<Estimate> {
  const url = process.env["AI_SERVICE_URL"];
  if (url) {
    try {
      const res = await fetch(`${url.replace(/\/+$/, "")}/estimate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (res.ok) return (await res.json()) as Estimate;
      logger.warn({ status: res.status }, "AI service estimate failed; using local");
    } catch (err) {
      logger.warn({ err }, "AI service unreachable; using local estimate");
    }
  }
  return estimateLocal(input);
}
