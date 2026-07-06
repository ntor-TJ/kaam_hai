import { db, jobsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

import { on } from "../../lib/events";
import { logger } from "../../lib/logger";
import { notifyUser } from "./dispatcher";

async function jobTitle(jobId: string): Promise<string> {
  const [job] = await db
    .select({ title: jobsTable.title })
    .from(jobsTable)
    .where(eq(jobsTable.id, jobId))
    .limit(1);
  return job?.title ?? "a job";
}

/**
 * Wire domain events to notifications. Called once at startup. Handlers are
 * best-effort — a delivery failure is logged, never thrown.
 */
export function registerNotificationHandlers(): void {
  on("ApplicationCreated", ({ jobId, workerId }) => {
    void (async () => {
      const [job] = await db
        .select({ contractorId: jobsTable.contractorId, title: jobsTable.title })
        .from(jobsTable)
        .where(eq(jobsTable.id, jobId))
        .limit(1);
      if (!job) return;
      await notifyUser(job.contractorId, {
        type: "application_update",
        title: "New application",
        body: `A worker applied to "${job.title}"`,
        data: { jobId, workerId },
      });
    })().catch((err) => logger.error({ err }, "notify ApplicationCreated failed"));
  });

  on("WorkerHired", ({ jobId, workerId }) => {
    void (async () => {
      const title = await jobTitle(jobId);
      await notifyUser(workerId, {
        type: "hire_confirmation",
        title: "You're hired! 🎉",
        body: `You've been accepted for "${title}". The contractor will reach out.`,
        data: { jobId },
      });
    })().catch((err) => logger.error({ err }, "notify WorkerHired failed"));
  });

  on("MessageSent", ({ conversationId, toUserId, preview }) => {
    void notifyUser(toUserId, {
      type: "message",
      title: "New message",
      body: preview,
      data: { conversationId },
    }).catch((err) => logger.error({ err }, "notify MessageSent failed"));
  });

  logger.info("Notification handlers registered");
}
