import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Push-notification device tokens (FCM/APNs/Expo). Unique per token so
 * re-registration is idempotent; one user can have several devices.
 */
export const deviceTokensTable = pgTable(
  "device_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    token: text("token").notNull(),
    platform: text("platform").notNull().default("expo"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("device_tokens_token_uq").on(t.token),
    index("device_tokens_user_idx").on(t.userId),
  ],
);

export type DeviceToken = typeof deviceTokensTable.$inferSelect;
