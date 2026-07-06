import { db, deviceTokensTable, notificationsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

import { logger } from "../../lib/logger";

type NotificationEnum = (typeof notificationsTable.$inferInsert)["type"];

export interface NotificationInput {
  type: NotificationEnum;
  title: string;
  body?: string;
  data?: Record<string, unknown>;
}

/** Push transport. Dev logs; prod swaps in Expo/FCM with no call-site change. */
interface PushProvider {
  send(tokens: string[], n: NotificationInput): Promise<void>;
}

class ConsolePushProvider implements PushProvider {
  async send(tokens: string[], n: NotificationInput): Promise<void> {
    logger.info({ tokens: tokens.length, title: n.title }, "[dev] push");
  }
}

/** Expo push service — works with Expo push tokens without an API key. */
class ExpoPushProvider implements PushProvider {
  async send(tokens: string[], n: NotificationInput): Promise<void> {
    const messages = tokens.map((to) => ({
      to,
      title: n.title,
      body: n.body ?? "",
      data: n.data ?? {},
    }));
    const res = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(messages),
    });
    if (!res.ok) {
      logger.error({ status: res.status }, "Expo push failed");
    }
  }
}

const pushProvider: PushProvider =
  process.env["EXPO_PUSH_ENABLED"] === "true"
    ? new ExpoPushProvider()
    : new ConsolePushProvider();

// TODO(prod): WhatsApp Business API provider (Meta) selected via env — the
// primary rail for workers. Persist + push covers the MVP.

/**
 * Persist an in-app notification for a user and fan it out to their registered
 * push devices. Best-effort: delivery failures don't fail the caller.
 */
export async function notifyUser(
  userId: string,
  n: NotificationInput,
): Promise<void> {
  await db.insert(notificationsTable).values({
    userId,
    type: n.type,
    title: n.title,
    body: n.body ?? null,
    data: n.data ?? null,
  });

  const tokens = await db
    .select({ token: deviceTokensTable.token })
    .from(deviceTokensTable)
    .where(eq(deviceTokensTable.userId, userId));

  if (tokens.length > 0) {
    await pushProvider.send(
      tokens.map((t) => t.token),
      n,
    );
  }
}
