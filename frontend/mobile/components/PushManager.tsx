import { registerDevice } from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";

import { useAuth } from "@/context/AuthContext";
import { registerForPush } from "@/lib/push";

/**
 * Registers the device's push token once signed in, and deep-links when a
 * notification is tapped. Renders nothing. No-ops on web/simulator.
 */
export function PushManager() {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status !== "authenticated") return;
    (async () => {
      const token = await registerForPush();
      if (!token) return;
      try {
        await registerDevice({ token, platform: "expo" });
      } catch {
        // best-effort; retried on next launch
      }
    })();
  }, [status]);

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, unknown>;
      if (typeof data?.conversationId === "string") {
        router.push({ pathname: "/chat/[id]", params: { id: data.conversationId } });
      } else if (typeof data?.jobId === "string") {
        router.push("/(worker)/applications");
      }
    });
    return () => sub.remove();
  }, [router]);

  return null;
}
