import type { NextFunction, Request, Response } from "express";
import { z, ZodError, type ZodTypeAny } from "zod";

import { logger } from "./logger";

/**
 * A domain/HTTP error with a status code. Throw these from services; the
 * error middleware turns them into the standard `{ error, message }` body.
 */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export const badRequest = (code: string, message?: string) =>
  new HttpError(400, code, message);
export const unauthorized = (message?: string) =>
  new HttpError(401, "unauthorized", message);
export const forbidden = (message?: string) =>
  new HttpError(403, "forbidden", message);
export const notFound = (message?: string) =>
  new HttpError(404, "not_found", message);
export const conflict = (code: string, message?: string) =>
  new HttpError(409, code, message);
export const tooManyRequests = (message?: string) =>
  new HttpError(429, "rate_limited", message);

/** Parse and validate a value with Zod, throwing a 400 HttpError on failure. */
export function parse<S extends ZodTypeAny>(
  schema: S,
  value: unknown,
): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw badRequest(
      "validation_error",
      issue ? `${issue.path.join(".")}: ${issue.message}` : "Invalid input",
    );
  }
  return result.data;
}

/** 404 for any route that didn't match — returns the standard JSON envelope. */
export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: "not_found",
    message: `No route for ${req.method} ${req.path}`,
  });
}

/**
 * Terminal error-handling middleware. Express 5 forwards rejected async
 * handlers here automatically. Every error path returns the same
 * `{ error, message }` shape so clients can rely on it.
 */
export function errorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: "validation_error", message: err.message });
    return;
  }

  // body-parser & other libraries attach a numeric status + type on 4xx errors
  // (malformed JSON = entity.parse.failed, oversized body = entity.too.large).
  const e = err as { status?: number; statusCode?: number; type?: string };
  const status = e.status ?? e.statusCode;
  if (typeof status === "number" && status >= 400 && status < 500) {
    const code =
      e.type === "entity.parse.failed"
        ? "malformed_json"
        : e.type === "entity.too.large"
          ? "payload_too_large"
          : "bad_request";
    res.status(status).json({
      error: code,
      message: err instanceof Error ? err.message : "Bad request",
    });
    return;
  }

  const requestId = (req as { id?: string }).id;
  logger.error({ err, requestId }, "Unhandled error");
  res.status(500).json({ error: "internal_error", requestId });
}
