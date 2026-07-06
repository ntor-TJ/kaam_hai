import { db, usersTable } from "@workspace/db";
import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { HealthCheckResponse } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json(data);
});

/** Readiness — verifies the database is reachable. */
router.get("/readyz", async (_req, res) => {
  let dbOk = false;
  try {
    await db.select({ n: sql<number>`1` }).from(usersTable).limit(1);
    dbOk = true;
  } catch {
    dbOk = false;
  }
  res
    .status(dbOk ? 200 : 503)
    .json({ status: dbOk ? "ready" : "degraded", db: dbOk });
});

export default router;
