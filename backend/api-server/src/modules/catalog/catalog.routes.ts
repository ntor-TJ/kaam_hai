import { db, localitiesTable, tradesTable } from "@workspace/db";
import { Router, type IRouter } from "express";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";

import { parse } from "../../lib/http";

const router: IRouter = Router();

/** Public reference data: the construction trade taxonomy. */
router.get("/trades", async (_req, res) => {
  const trades = await db
    .select()
    .from(tradesTable)
    .orderBy(asc(tradesTable.sortOrder), asc(tradesTable.code));
  res.json(trades);
});

const localityQuerySchema = z.object({
  city: z.string().default("Hyderabad"),
  // Query booleans: coerce.boolean() treats "false" as true, so parse explicitly.
  isAdda: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "true")),
});

/** Localities for pickers (GHMC wards & labour addas). */
router.get("/localities", async (req, res) => {
  const { city, isAdda } = parse(localityQuerySchema, req.query);
  const localities = await db
    .select()
    .from(localitiesTable)
    .where(
      and(
        eq(localitiesTable.city, city),
        ...(isAdda === undefined ? [] : [eq(localitiesTable.isAdda, isAdda)]),
      ),
    )
    .orderBy(asc(localitiesTable.name));
  res.json(localities);
});

export default router;
