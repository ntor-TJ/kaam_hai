import { db, deviceTokensTable, notificationsTable } from "@workspace/db";
import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { requireAuth } from "../../middlewares/auth";
import { parse } from "../../lib/http";

const router: IRouter = Router();

router.get("/notifications", requireAuth, async (req, res) => {
  const rows = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.userId, req.user!.id))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(100);
  res.json(rows);
});

router.post("/notifications/read-all", requireAuth, async (req, res) => {
  await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(
      and(
        eq(notificationsTable.userId, req.user!.id),
        eq(notificationsTable.isRead, false),
      ),
    );
  res.status(204).end();
});

router.post("/notifications/:id/read", requireAuth, async (req, res) => {
  const id = parse(z.string().uuid(), req.params.id);
  await db
    .update(notificationsTable)
    .set({ isRead: true })
    .where(
      and(
        eq(notificationsTable.id, id),
        eq(notificationsTable.userId, req.user!.id),
      ),
    );
  res.status(204).end();
});

const deviceSchema = z.object({
  token: z.string().min(1),
  platform: z.enum(["expo", "fcm", "apns"]).default("expo"),
});

router.post("/me/devices", requireAuth, async (req, res) => {
  const input = parse(deviceSchema, req.body);
  await db
    .insert(deviceTokensTable)
    .values({
      userId: req.user!.id,
      token: input.token,
      platform: input.platform,
    })
    .onConflictDoUpdate({
      target: deviceTokensTable.token,
      set: { userId: req.user!.id, platform: input.platform },
    });
  res.status(204).end();
});

export default router;
