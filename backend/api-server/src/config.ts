/**
 * Centralised, validated access to environment configuration.
 * Fail fast at boot if a required secret is missing.
 */

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} environment variable is required`);
  return v;
}

function optionalInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

const isProduction = process.env.NODE_ENV === "production";

export const config = {
  isProduction,
  auth: {
    // In non-prod we allow a dev default so the server boots without secrets.
    jwtSecret: isProduction
      ? required("JWT_SECRET")
      : process.env["JWT_SECRET"] ?? "dev-access-secret-change-me",
    accessTtlSeconds: optionalInt("ACCESS_TTL_SECONDS", 15 * 60),
    refreshTtlDays: optionalInt("REFRESH_TTL_DAYS", 30),
    // Phones allowed to sign in as admin in production (comma-separated).
    adminPhones: (process.env["ADMIN_PHONES"] ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  },
  otp: {
    ttlSeconds: optionalInt("OTP_TTL_SECONDS", 5 * 60),
    maxAttempts: optionalInt("OTP_MAX_ATTEMPTS", 5),
    length: 6,
    // Pepper mixed into the code hash. Not the only defence, but cheap.
    pepper: process.env["OTP_PEPPER"] ?? "dev-otp-pepper-change-me",
    // Rate limit: max requests per phone per window.
    rateMax: optionalInt("OTP_RATE_MAX", 5),
    rateWindowSeconds: optionalInt("OTP_RATE_WINDOW_SECONDS", 15 * 60),
    // Minimum gap between two OTP sends to the same phone (anti-spam / cost).
    resendCooldownSeconds: optionalInt("OTP_RESEND_COOLDOWN_SECONDS", 30),
    // Rate limit: max OTP requests per client IP per window.
    ipRateMax: optionalInt("OTP_IP_RATE_MAX", 15),
    ipRateWindowSeconds: optionalInt("OTP_IP_RATE_WINDOW_SECONDS", 15 * 60),
    // When true (dev), the generated code is returned in the response/logs.
    exposeInDev: !isProduction,
  },
  attendance: {
    // Max distance (metres) from the job site allowed for a valid check-in.
    geofenceMeters: optionalInt("GEOFENCE_METERS", 250),
  },
};
