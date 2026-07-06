import {
  setAuthTokenGetter,
  setBaseUrl,
  setUnauthorizedHandler,
} from "@workspace/api-client-react";

const TOKEN_KEY = "kh_admin_token";
const REFRESH_KEY = "kh_admin_refresh";
const PHONE_KEY = "kh_admin_phone";

export const API_BASE_URL =
  (import.meta.env.VITE_API_URL as string | undefined) ?? "";

let configured = false;

/** Wire the shared API client to admin token storage. Call once at startup. */
export function configureApi(): void {
  if (configured) return;
  configured = true;
  setBaseUrl(API_BASE_URL || null);
  setAuthTokenGetter(() => localStorage.getItem(TOKEN_KEY));
  setUnauthorizedHandler(async () => {
    // Simple policy: a 401 means the admin session lapsed — force re-login.
    clearTokens();
    location.reload();
    return null;
  });
}

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const getAdminPhone = () => localStorage.getItem(PHONE_KEY) ?? "";

export function saveSession(access: string, refresh: string, phone: string): void {
  localStorage.setItem(TOKEN_KEY, access);
  localStorage.setItem(REFRESH_KEY, refresh);
  localStorage.setItem(PHONE_KEY, phone);
}

export function clearTokens(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(PHONE_KEY);
}
