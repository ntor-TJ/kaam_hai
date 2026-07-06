import { db, usersTable } from "@workspace/db";
import { Router, type IRouter } from "express";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";

import { config } from "../../config";
import { badRequest, forbidden, parse, tooManyRequests } from "../../lib/http";
import { rateLimit } from "../../lib/rateLimit";
import { requestOtp, verifyOtp } from "./otp.service";
import {
  issueRefreshToken,
  revokeRefreshToken,
  rotateRefreshToken,
  signAccessToken,
} from "./token.service";

const router: IRouter = Router();

// Indian E.164, e.g. +919876543210. Kept permissive; normalise upstream.
const phoneSchema = z
  .string()
  .regex(/^\+?[0-9]{10,15}$/, "Enter a valid phone number");
const loginRoleSchema = z.enum(["worker", "contractor", "owner", "admin"]);

const otpRequestSchema = z.object({
  phone: phoneSchema,
  role: loginRoleSchema,
});
const otpVerifySchema = z.object({
  phone: phoneSchema,
  role: loginRoleSchema,
  code: z.string().min(4).max(8),
});
const refreshSchema = z.object({ refreshToken: z.string().min(10) });

router.post("/auth/otp/request", async (req, res) => {
  // Per-IP throttle before we touch the DB or SMS provider.
  const ipLimit = rateLimit(
    `otp_ip:${req.ip ?? "unknown"}`,
    config.otp.ipRateMax,
    config.otp.ipRateWindowSeconds * 1000,
  );
  if (!ipLimit.ok) {
    throw tooManyRequests(
      `Too many requests. Try again in ${ipLimit.retryAfterSeconds}s.`,
    );
  }

  const { phone } = parse(otpRequestSchema, req.body);
  const result = await requestOtp(phone);
  res.json({
    challengeId: result.challengeId,
    expiresInSeconds: result.expiresInSeconds,
    ...(result.devCode ? { devCode: result.devCode } : {}),
  });
});

router.post("/auth/otp/verify", async (req, res) => {
  const { phone, role, code } = parse(otpVerifySchema, req.body);

  // Admin sign-in is gated to an allowlist in production.
  if (role === "admin" && config.isProduction && !config.auth.adminPhones.includes(phone)) {
    throw forbidden("Admin access is not enabled for this number");
  }

  const ok = await verifyOtp(phone, code);
  if (!ok) throw badRequest("otp_invalid", "Incorrect code.");

  // Find-or-create the account for this (phone, role).
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(
      and(
        eq(usersTable.phone, phone),
        eq(usersTable.role, role),
        isNull(usersTable.deletedAt),
      ),
    )
    .limit(1);

  let user = existing;
  const isNewUser = !existing;
  if (!user) {
    const [created] = await db
      .insert(usersTable)
      .values({ phone, role })
      .returning();
    user = created!;
  }

  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const refreshToken = await issueRefreshToken(user.id);

  res.json({
    tokens: { accessToken, refreshToken },
    user: {
      id: user.id,
      phone: user.phone,
      role: user.role,
      language: user.language,
      status: user.status,
    },
    isNewUser,
  });
});

router.post("/auth/refresh", async (req, res) => {
  const { refreshToken } = parse(refreshSchema, req.body);
  const rotated = await rotateRefreshToken(refreshToken);
  res.json({
    accessToken: rotated.accessToken,
    refreshToken: rotated.refreshToken,
  });
});

router.post("/auth/logout", async (req, res) => {
  const { refreshToken } = parse(refreshSchema, req.body);
  await revokeRefreshToken(refreshToken);
  res.status(204).end();
});

export default router;
