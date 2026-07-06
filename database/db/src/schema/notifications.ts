import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { notificationType } from "./enums";

/**
 * In-app notification inbox. Delivery over push (FCM) / WhatsApp is handled by
 * the notifications worker; this table is the durable record + unread badge.
 */
export const notificationsTable = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    type: notificationType("type").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    /** Arbitrary payload for deep-linking (jobId, applicationId, ...). */
    data: jsonb("data"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.isRead, t.createdAt)],
);

export type Notification = typeof notificationsTable.$inferSelect;
