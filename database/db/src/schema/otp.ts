import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Short-lived phone OTP challenges. We store only a hash of the code (never the
 * plaintext). `attempts` + `expiresAt` back the rate-limit / lockout policy.
 * A row is consumed (consumedAt set) on successful verification.
 */
export const otpChallengesTable = pgTable(
  "otp_challenges",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phone: text("phone").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("otp_phone_created_idx").on(t.phone, t.createdAt)],
);

export const insertOtpChallengeSchema = createInsertSchema(
  otpChallengesTable,
).omit({ id: true, attempts: true, consumedAt: true, createdAt: true });
export type InsertOtpChallenge = z.infer<typeof insertOtpChallengeSchema>;
export type OtpChallenge = typeof otpChallengesTable.$inferSelect;

/**
 * Rotating refresh-token store (opaque token hash). Enables refresh-token
 * rotation and per-device revocation.
 */
export const refreshTokensTable = pgTable(
  "refresh_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("refresh_user_idx").on(t.userId)],
);

export type RefreshToken = typeof refreshTokensTable.$inferSelect;
