import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import type { NextFunction, Request, Response } from "express";

import { forbidden, unauthorized } from "../lib/http";
import { verifyAccessToken } from "../modules/auth/token.service";

/** Authenticated principal attached to the request by `requireAuth`. */
export interface AuthUser {
  id: string;
  role: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/**
 * Require a valid Bearer access token and an active account; attaches req.user.
 * The status check blocks tokens that were valid at issue time but whose account
 * has since been suspended or deleted (DPDP erasure). One PK lookup per request —
 * a candidate for a short Redis cache at scale.
 */
export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    throw unauthorized("Missing Bearer token");
  }
  const claims = verifyAccessToken(header.slice("Bearer ".length).trim());

  const [account] = await db
    .select({ status: usersTable.status, deletedAt: usersTable.deletedAt })
    .from(usersTable)
    .where(eq(usersTable.id, claims.sub))
    .limit(1);
  if (!account || account.deletedAt) throw unauthorized("Account not found");
  if (account.status === "suspended") throw forbidden("Account suspended");

  req.user = { id: claims.sub, role: claims.role };
  next();
}

/** Require the authenticated user to hold one of the given roles. */
export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) throw unauthorized();
    if (!roles.includes(req.user.role)) {
      throw forbidden(`Requires role: ${roles.join(" or ")}`);
    }
    next();
  };
}
