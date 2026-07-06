import { pgEnum } from "drizzle-orm/pg-core";

/**
 * Shared enumerations for the Kaam Hai domain.
 * Keep values snake_case; they are stored verbatim in Postgres.
 */

export const userRole = pgEnum("user_role", [
  "worker",
  "contractor",
  "owner",
  "admin",
]);

export const userStatus = pgEnum("user_status", [
  "active",
  "suspended",
  "deleted",
]);

/** KYC / trust lifecycle used by profiles and documents. */
export const verificationStatus = pgEnum("verification_status", [
  "unverified",
  "pending",
  "verified",
  "rejected",
]);

/** How a wage is expressed. `piece` = per-unit (per sqft / brass / running-ft). */
export const wageType = pgEnum("wage_type", ["daily", "monthly", "piece"]);

export const skillLevel = pgEnum("skill_level", [
  "unskilled",
  "semi_skilled",
  "skilled",
]);

export const jobStatus = pgEnum("job_status", [
  "draft",
  "open",
  "in_progress",
  "filled",
  "completed",
  "cancelled",
]);

export const urgency = pgEnum("urgency", ["normal", "urgent"]);

export const applicationStatus = pgEnum("application_status", [
  "applied",
  "shortlisted",
  "accepted",
  "rejected",
  "withdrawn",
]);

export const attendanceStatus = pgEnum("attendance_status", [
  "full_day",
  "half_day",
  "absent",
  "overtime",
]);

/** Wallet ledger entry types. `advance` = peshgi paid to worker upfront. */
export const ledgerEntryType = pgEnum("ledger_entry_type", [
  "credit",
  "debit",
  "advance",
  "settlement",
]);

export const payoutStatus = pgEnum("payout_status", [
  "pending",
  "processing",
  "paid",
  "failed",
]);

export const quotationStatus = pgEnum("quotation_status", [
  "requested",
  "submitted",
  "accepted",
  "rejected",
  "expired",
]);

export const projectStatus = pgEnum("project_status", [
  "planning",
  "in_progress",
  "completed",
  "on_hold",
]);

export const notificationType = pgEnum("notification_type", [
  "job_alert",
  "application_update",
  "hire_confirmation",
  "payment",
  "message",
  "announcement",
]);
