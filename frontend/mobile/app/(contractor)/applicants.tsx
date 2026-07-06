import { Feather } from "@expo/vector-icons";
import {
  useListMyApplications,
  useOpenConversation,
  useUpdateApplicationStatus,
} from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useToast } from "@/context/ToastContext";
import { track } from "@/lib/analytics";
import { useColors } from "@/hooks/useColors";

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  accepted: { label: "Hired", color: "#16A34A" },
  rejected: { label: "Rejected", color: "#DC2626" },
  shortlisted: { label: "Shortlisted", color: "#2563EB" },
  withdrawn: { label: "Withdrawn", color: "#6B7280" },
};

const prettyTrade = (code?: string | null) =>
  (code ?? "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function ApplicantsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();

  const router = useRouter();
  const appsQuery = useListMyApplications();
  const updateStatus = useUpdateApplicationStatus();
  const openConv = useOpenConversation();

  const chat = async (otherUserId: string, jobId: string, name: string) => {
    try {
      const conv = await openConv.mutateAsync({ data: { otherUserId, jobId } });
      router.push({ pathname: "/chat/[id]", params: { id: conv.id, name } });
    } catch {
      showToast("Couldn't open chat", "error");
    }
  };

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;

  const applications = appsQuery.data ?? [];

  const decide = async (id: string, status: "accepted" | "rejected") => {
    try {
      await updateStatus.mutateAsync({ id, data: { status } });
      if (status === "accepted") track("hired", { applicationId: id });
      showToast(status === "accepted" ? "Worker hired 🎉" : "Application rejected", status === "accepted" ? "success" : "info");
      appsQuery.refetch();
    } catch {
      showToast("Couldn't update", "error");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Applicants</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Workers who applied to your jobs
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: bottomPadding }} showsVerticalScrollIndicator={false}>
        {appsQuery.isLoading ? (
          <ActivityIndicator color={colors.secondary} style={{ marginTop: 40 }} />
        ) : applications.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="users" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No applicants yet. Post a job to start receiving applications.
            </Text>
          </View>
        ) : (
          applications.map((app) => {
            const w = app.worker;
            const badge = STATUS_LABEL[app.status];
            const pending = app.status === "applied" || app.status === "shortlisted";
            return (
              <View key={app.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.row}>
                  <View style={[styles.avatar, { backgroundColor: colors.secondary + "20" }]}>
                    <Text style={[styles.avatarText, { color: colors.secondary }]}>
                      {(w?.name ?? "W").charAt(0)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>{w?.name ?? "Worker"}</Text>
                    <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                      {prettyTrade(w?.primaryTradeCode) || "Worker"} · {w?.experienceYears ?? 0} yrs · ⭐ {(w?.ratingAvg ?? 0).toFixed(1)}
                    </Text>
                    <Text style={[styles.forJob, { color: colors.mutedForeground }]} numberOfLines={1}>
                      for “{app.job?.title ?? "job"}”
                    </Text>
                  </View>
                  {badge && (
                    <Text style={[styles.badge, { color: badge.color }]}>{badge.label}</Text>
                  )}
                </View>

                {pending && (
                  <View style={styles.actions}>
                    <TouchableOpacity
                      style={[styles.actionBtn, { borderColor: colors.border }]}
                      onPress={() => decide(app.id, "rejected")}
                      disabled={updateStatus.isPending}
                    >
                      <Feather name="x" size={16} color={colors.mutedForeground} />
                      <Text style={[styles.actionText, { color: colors.mutedForeground }]}>Reject</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, { backgroundColor: colors.secondary, borderColor: colors.secondary }]}
                      onPress={() => decide(app.id, "accepted")}
                      disabled={updateStatus.isPending}
                    >
                      <Feather name="check" size={16} color="#fff" />
                      <Text style={[styles.actionText, { color: "#fff" }]}>Hire</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {app.status === "accepted" && w && (
                  <View style={styles.actions}>
                    {w.phone && (
                      <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: "#16A34A", borderColor: "#16A34A" }]}
                        onPress={() => Linking.openURL(`tel:${w.phone}`)}
                      >
                        <Feather name="phone" size={16} color="#fff" />
                        <Text style={[styles.actionText, { color: "#fff" }]}>Call</Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={[styles.actionBtn, { borderColor: colors.border }]}
                      onPress={() => chat(w.userId, app.jobId, w.name)}
                    >
                      <Feather name="message-circle" size={16} color={colors.foreground} />
                      <Text style={[styles.actionText, { color: colors.foreground }]}>Chat</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, { borderColor: colors.border }]}
                      onPress={() => router.push({ pathname: "/rate", params: { toUserId: w.userId, jobId: app.jobId, name: w.name } })}
                    >
                      <Feather name="star" size={16} color="#F59E0B" />
                      <Text style={[styles.actionText, { color: colors.foreground }]}>Rate</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  subtitle: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 18, fontFamily: "Inter_700Bold" },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  meta: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  forJob: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  badge: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
  actionBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 42, borderRadius: 10, borderWidth: 1.5 },
  actionText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  empty: { alignItems: "center", gap: 12, paddingHorizontal: 40, paddingVertical: 60 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium", textAlign: "center" },
});
