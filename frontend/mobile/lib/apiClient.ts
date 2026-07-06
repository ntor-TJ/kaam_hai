import {
  setAuthTokenGetter,
  setBaseUrl,
  setUnauthorizedHandler,
} from "@workspace/api-client-react";

/**
 * Central wiring between the generated API client and the app's auth state.
 *
 * The generated `customFetch` exposes three module-level hooks; we register:
 *  - a base URL (so native bundles reach the remote API),
 *  - an access-token getter (reads the in-memory token, kept in sync by AuthContext),
 *  - a 401 handler (refreshes the session and lets the request retry once).
 *
 * Set `EXPO_PUBLIC_API_URL` (e.g. https://api.kaamhai.dev) for device/native
 * builds. On web it may stay empty to use same-origin relative `/api` paths.
 */
export const API_BASE_URL: string | null =
  process.env.EXPO_PUBLIC_API_URL ?? null;

let accessToken: string | null = null;
let refreshHandler: (() => Promise<string | null>) | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function setRefreshHandler(
  handler: (() => Promise<string | null>) | null,
): void {
  refreshHandler = handler;
}

let configured = false;

/** Idempotent one-time configuration. Call before the first API request. */
export function configureApiClient(): void {
  if (configured) return;
  configured = true;
  setBaseUrl(API_BASE_URL);
  setAuthTokenGetter(() => accessToken);
  setUnauthorizedHandler(async () => (refreshHandler ? refreshHandler() : null));
}
