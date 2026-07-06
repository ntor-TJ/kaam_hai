/**
 * Lightweight analytics funnel. Dev logs to console; production forwards to a
 * provider (PostHog/Segment/Firebase) when EXPO_PUBLIC_ANALYTICS_KEY is set.
 * Keep the event names stable — they define the launch funnel:
 *   app_open → language → role → signed_in → profile_completed → job_viewed
 *            → applied → hired → checked_in → paid   (owner: quotation_submitted)
 */
export type FunnelEvent =
  | "app_open"
  | "language_selected"
  | "role_selected"
  | "otp_requested"
  | "signed_in"
  | "profile_completed"
  | "job_viewed"
  | "applied"
  | "hired"
  | "checked_in"
  | "paid"
  | "quotation_submitted";

let currentUserId: string | null = null;

export function identify(userId: string | null): void {
  currentUserId = userId;
}

export function track(event: FunnelEvent, props?: Record<string, unknown>): void {
  const payload = { event, userId: currentUserId, ts: Date.now(), ...props };
  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log("[analytics]", payload);
    return;
  }
  // TODO(prod): batch + POST to the analytics provider using
  // process.env.EXPO_PUBLIC_ANALYTICS_KEY. No-op until configured.
}
