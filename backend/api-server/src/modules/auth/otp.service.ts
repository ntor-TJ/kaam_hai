import crypto from "node:crypto";

import { db, otpChallengesTable } from "@workspace/db";
import { and, desc, eq, gte, isNull } from "drizzle-orm";

import { config } from "../../config";
import { logger } from "../../lib/logger";
import { badRequest, tooManyRequests } from "../../lib/http";

/**
 * SMS delivery abstraction. Dev uses the console; production swaps in an
 * MSG91/Gupshup adapter (India-native, DLT-compliant) with no call-site change.
 */
export interface SmsProvider {
  sendOtp(phone: string, code: string): Promise<void>;
}

class ConsoleSmsProvider implements SmsProvider {
  async sendOtp(phone: string, code: string): Promise<void> {
    logger.info({ phone, code }, "[dev] OTP (not really sent)");
  }
}

/**
 * MSG91 OTP provider (India-native, DLT-compliant). Uses MSG91's OTP endpoint
 * with a pre-approved template. Enable by setting MSG91_AUTHKEY + template id.
 * Dependency-free (global fetch) so it needs no extra packages.
 */
class Msg91SmsProvider implements SmsProvider {
  constructor(
    private authKey: string,
    private templateId: string,
    private senderId: string,
  ) {}

  async sendOtp(phone: string, code: string): Promise<void> {
    // MSG91 wants the national number prefixed with country code, no '+'.
    const national = phone.replace(/^\+?91/, "").replace(/^0/, "");
    const res = await fetch("https://control.msg91.com/api/v5/otp", {
      method: "POST",
      headers: { "Content-Type": "application/json", authkey: this.authKey },
      body: JSON.stringify({
        template_id: this.templateId,
        mobile: `91${national}`,
        sender: this.senderId,
        otp: code,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      logger.error({ status: res.status, body }, "MSG91 send failed");
      throw new Error("Failed to send OTP");
    }
  }
}

function selectSmsProvider(): SmsProvider {
  const authKey = process.env["MSG91_AUTHKEY"];
  const templateId = process.env["MSG91_TEMPLATE_ID"];
  const senderId = process.env["MSG91_SENDER_ID"] ?? "KAAMHI";
  if (authKey && templateId) {
    return new Msg91SmsProvider(authKey, templateId, senderId);
  }
  return new ConsoleSmsProvider();
}

const smsProvider: SmsProvider = selectSmsProvider();

const hashCode = (phone: string, code: string): string =>
  crypto
    .createHash("sha256")
    .update(`${phone}:${code}:${config.otp.pepper}`)
    .digest("hex");

function generateCode(): string {
  const max = 10 ** config.otp.length;
  return crypto
    .randomInt(0, max)
    .toString()
    .padStart(config.otp.length, "0");
}

/** Mask a phone for logs/metrics: keep the last 4 digits only. */
const maskPhone = (phone: string): string =>
  phone.length <= 4 ? "****" : `****${phone.slice(-4)}`;

export interface RequestOtpResult {
  challengeId: string;
  expiresInSeconds: number;
  /** Present only in dev (config.otp.exposeInDev). */
  devCode?: string;
}

/** Create and dispatch an OTP challenge, enforcing a per-phone rate limit. */
export async function requestOtp(phone: string): Promise<RequestOtpResult> {
  const windowStart = new Date(Date.now() - config.otp.rateWindowSeconds * 1000);
  const recent = await db
    .select({ id: otpChallengesTable.id })
    .from(otpChallengesTable)
    .where(
      and(
        eq(otpChallengesTable.phone, phone),
        gte(otpChallengesTable.createdAt, windowStart),
      ),
    );
  if (recent.length >= config.otp.rateMax) {
    logger.warn({ metric: "otp_rate_limited", phone: maskPhone(phone) });
    throw tooManyRequests("Too many OTP requests. Try again later.");
  }

  // Resend cooldown: enforce a minimum gap since the last code for this phone.
  const [latest] = await db
    .select({ createdAt: otpChallengesTable.createdAt })
    .from(otpChallengesTable)
    .where(eq(otpChallengesTable.phone, phone))
    .orderBy(desc(otpChallengesTable.createdAt))
    .limit(1);
  if (latest) {
    const sinceMs = Date.now() - latest.createdAt.getTime();
    const cooldownMs = config.otp.resendCooldownSeconds * 1000;
    if (sinceMs < cooldownMs) {
      const wait = Math.ceil((cooldownMs - sinceMs) / 1000);
      throw tooManyRequests(`Please wait ${wait}s before requesting another code.`);
    }
  }

  const code = generateCode();
  const expiresAt = new Date(Date.now() + config.otp.ttlSeconds * 1000);
  const [row] = await db
    .insert(otpChallengesTable)
    .values({ phone, codeHash: hashCode(phone, code), expiresAt })
    .returning({ id: otpChallengesTable.id });

  await smsProvider.sendOtp(phone, code);
  logger.info({ metric: "otp_requested", phone: maskPhone(phone) }, "OTP requested");

  return {
    challengeId: row!.id,
    expiresInSeconds: config.otp.ttlSeconds,
    ...(config.otp.exposeInDev ? { devCode: code } : {}),
  };
}

/**
 * Verify the most recent live challenge for a phone. Increments attempts and
 * consumes the challenge on success. Returns true if the code matched.
 */
export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  const [challenge] = await db
    .select()
    .from(otpChallengesTable)
    .where(
      and(
        eq(otpChallengesTable.phone, phone),
        isNull(otpChallengesTable.consumedAt),
        gte(otpChallengesTable.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(otpChallengesTable.createdAt))
    .limit(1);

  if (!challenge) throw badRequest("otp_expired", "No valid OTP. Request a new one.");

  if (challenge.attempts >= config.otp.maxAttempts) {
    throw tooManyRequests("Too many attempts. Request a new OTP.");
  }

  const matches = challenge.codeHash === hashCode(phone, code);

  if (!matches) {
    await db
      .update(otpChallengesTable)
      .set({ attempts: challenge.attempts + 1 })
      .where(eq(otpChallengesTable.id, challenge.id));
    logger.warn({ metric: "otp_verify_failed", phone: maskPhone(phone) });
    return false;
  }

  await db
    .update(otpChallengesTable)
    .set({ consumedAt: new Date() })
    .where(eq(otpChallengesTable.id, challenge.id));
  logger.info({ metric: "otp_verified", phone: maskPhone(phone) }, "OTP verified");
  return true;
}
