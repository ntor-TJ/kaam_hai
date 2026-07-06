import crypto from "node:crypto";

import { db, refreshTokensTable, usersTable } from "@workspace/db";
import { and, eq, gt, isNull } from "drizzle-orm";
import jwt from "jsonwebtoken";

import { config } from "../../config";
import { unauthorized } from "../../lib/http";

export interface AccessClaims {
  sub: string; // userId
  role: string;
}

/** Sign a short-lived access JWT. */
export function signAccessToken(claims: AccessClaims): string {
  return jwt.sign(claims, config.auth.jwtSecret, {
    expiresIn: config.auth.accessTtlSeconds,
  });
}

/** Verify an access JWT, returning the claims or throwing 401. */
export function verifyAccessToken(token: string): AccessClaims {
  try {
    const decoded = jwt.verify(token, config.auth.jwtSecret);
    if (
      typeof decoded === "object" &&
      decoded !== null &&
      typeof (decoded as Record<string, unknown>)["sub"] === "string" &&
      typeof (decoded as Record<string, unknown>)["role"] === "string"
    ) {
      return {
        sub: (decoded as Record<string, string>)["sub"]!,
        role: (decoded as Record<string, string>)["role"]!,
      };
    }
    throw unauthorized("Malformed token");
  } catch {
    throw unauthorized("Invalid or expired token");
  }
}

const hashToken = (raw: string): string =>
  crypto.createHash("sha256").update(raw).digest("hex");

/**
 * Issue an opaque refresh token, persisting only its hash. Returns the raw
 * token (shown once to the client).
 */
export async function issueRefreshToken(userId: string): Promise<string> {
  const raw = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(
    Date.now() + config.auth.refreshTtlDays * 24 * 60 * 60 * 1000,
  );
  await db.insert(refreshTokensTable).values({
    userId,
    tokenHash: hashToken(raw),
    expiresAt,
  });
  return raw;
}

/**
 * Revoke a refresh token (sign out). Idempotent: unknown/already-revoked tokens
 * are a no-op so logout never leaks whether a token existed.
 */
export async function revokeRefreshToken(raw: string): Promise<void> {
  await db
    .update(refreshTokensTable)
    .set({ revokedAt: new Date() })
    .where(
      and(
        eq(refreshTokensTable.tokenHash, hashToken(raw)),
        isNull(refreshTokensTable.revokedAt),
      ),
    );
}

/**
 * Rotate a refresh token: validate the presented token, revoke it, and issue a
 * fresh pair. Reuse of a revoked/expired token is rejected.
 */
export async function rotateRefreshToken(raw: string): Promise<{
  userId: string;
  role: string;
  accessToken: string;
  refreshToken: string;
}> {
  const tokenHash = hashToken(raw);
  const [row] = await db
    .select()
    .from(refreshTokensTable)
    .where(
      and(
        eq(refreshTokensTable.tokenHash, tokenHash),
        isNull(refreshTokensTable.revokedAt),
        gt(refreshTokensTable.expiresAt, new Date()),
      ),
    )
    .limit(1);

  if (!row) throw unauthorized("Invalid refresh token");

  // Revoke the presented token (rotation).
  await db
    .update(refreshTokensTable)
    .set({ revokedAt: new Date() })
    .where(eq(refreshTokensTable.id, row.id));

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, row.userId))
    .limit(1);
  if (!user) throw unauthorized("User not found");

  const accessToken = signAccessToken({ sub: user.id, role: user.role });
  const refreshToken = await issueRefreshToken(user.id);
  return { userId: user.id, role: user.role, accessToken, refreshToken };
}
