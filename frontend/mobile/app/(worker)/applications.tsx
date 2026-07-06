import { Feather } from "@expo/vector-icons";
import {
  useListMyApplications,
  useListSavedJobs,
  useOpenConversation,
  useWithdrawApplication,
} from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React, { useState } from "react";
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
import { useColors } from "@/hooks/useColors";

const STATUS_CONFIG: Record<string, { label: string; color: string; bg: string }> = {
  applied: { label: "Pending", color: "#B45309", bg: "#FEF3C7" },
  shortlisted: { label: "Shortlisted", color: "#2563EB", bg: "#EFF6FF" },
  accepted: { label: "Hired 🎉", color: "#16A34A", bg: "#F0FDF4" },
  rejected: { label: "Not selected", color: "#DC2626", bg: "#FEF2F2" },
  withdrawn: { label: "Withdrawn", color: "#6B7280", bg: "#F3F4F6" },
};

const wageSuffix = (w: string) => (w === "monthly" ? "/mo" : w === "piece" ? "/unit" : "/day");

export default function ApplicationsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"applied" | "saved">("applied");

  const router = useRouter();
  const appsQuery = useListMyApplications();
  const savedQuery = useListSavedJobs();
  const withdraw = useWithdrawApplication();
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
  const saved = savedQuery.data ?? [];

  const onWithdraw = async (id: string) => {
    try {
      await withdraw.mutateAsync({ id });
      showToast("Application withdrawn", "success");
      appsQuery.refetch();
    } catch {
      showToast("Couldn't withdraw", "error");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>My Applications</Text>
        <View style={[styles.tabRow, { backgroundColor: colors.muted }]}>
          <TouchableOpacity style={[styles.tabBtn, tab === "applied" && { backgroundColor: colors.card }]} onPress={() => setTab("applied")}>
            <Text style={[styles.tabText, { color: tab === "applied" ? colors.foreground : colors.mutedForeground }]}>
              Applied ({applications.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabBtn, tab === "saved" && { backgroundColor: colors.card }]} onPress={() => setTab("saved")}>
            <Text style={[styles.tabText, { color: tab === "saved" ? colors.foreground : colors.mutedForeground }]}>
              Saved ({saved.length})
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
      >
        {tab === "applied" ? (
          appsQuery.isLoading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
          ) : applications.length === 0 ? (
            <Empty icon="send" title="No applications yet" desc="Apply to jobs from the home feed to track them here" colors={colors} />
          ) : (
            applications.map((app) => {
              const status = STATUS_CONFIG[app.status] ?? STATUS_CONFIG.applied!;
              const canWithdraw = app.status === "applied" || app.status === "shortlisted";
              return (
                <View key={app.id} style={[styles.appCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={styles.appHeader}>
                    <View style={[styles.appAvatar, { backgroundColor: colors.accent }]}>
                      <Text style={[styles.appAvatarText, { color: colors.accentForeground }]}>
                        {(app.job?.contractorName ?? app.job?.title ?? "J").charAt(0)}
                      </Text>
                    </View>
                    <View style={styles.appInfo}>
                      <Text style={[styles.appTitle, { color: colors.foreground }]} numberOfLines={1}>
                        {app.job?.title ?? "Job"}
                      </Text>
                      <Text style={[styles.appCompany, { color: colors.mutedForeground }]} numberOfLines={1}>
                        {app.job?.contractorName ?? "Contractor"}
                        {app.job?.localityName ? ` · ${app.job.localityName}` : ""}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                      <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
                    </View>
                  </View>
                  <View style={[styles.appFooter, { borderTopColor: colors.border }]}>
                    <Text style={[styles.salary, { color: colors.primary }]}>
                      {app.job ? `₹${app.job.rate.toLocaleString("en-IN")}${wageSuffix(app.job.wageType)}` : ""}
                    </Text>
                    {canWithdraw && (
                      <TouchableOpacity onPress={() => onWithdraw(app.id)} disabled={withdraw.isPending}>
                        <Text style={[styles.withdraw, { color: colors.mutedForeground }]}>Withdraw</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                  {app.status === "accepted" && app.job?.contractorId && (
                    <View style={styles.acceptedActions}>
                      {app.job?.contractorPhone && (
                        <TouchableOpacity
                          style={[styles.smallBtn, { backgroundColor: "#16A34A", borderColor: "#16A34A" }]}
                          onPress={() => Linking.openURL(`tel:${app.job!.contractorPhone}`)}
                        >
                          <Feather name="phone" size={14} color="#fff" />
                          <Text style={[styles.smallBtnText, { color: "#fff" }]}>Call</Text>
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity
                        style={[styles.smallBtn, { borderColor: colors.border }]}
                        onPress={() => chat(app.job!.contractorId!, app.jobId, app.job?.contractorName ?? "Contractor")}
                      >
                        <Feather name="message-circle" size={14} color={colors.foreground} />
                        <Text style={[styles.smallBtnText, { color: colors.foreground }]}>Chat</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.smallBtn, { borderColor: colors.border }]}
                        onPress={() => router.push({ pathname: "/rate", params: { toUserId: app.job!.contractorId!, jobId: app.jobId, name: app.job?.contractorName ?? "Contractor" } })}
                      >
                        <Feather name="star" size={14} color="#F59E0B" />
                        <Text style={[styles.smallBtnText, { color: colors.foreground }]}>Rate</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            })
          )
        ) : savedQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : saved.length === 0 ? (
          <Empty icon="bookmark" title="No saved jobs" desc="Tap the bookmark icon on any job to save it here" colors={colors} />
        ) : (
          saved.map((job) => (
            <View key={job.id} style={[styles.appCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.appTitle, { color: colors.foreground }]} numberOfLines={1}>{job.title}</Text>
              <Text style={[styles.appCompany, { color: colors.mutedForeground }]} numberOfLines={1}>
                {job.contractorName ?? "Contractor"}
                {job.localityName ? ` · ${job.localityName}` : ""}
              </Text>
              <Text style={[styles.salary, { color: colors.primary, marginTop: 8 }]}>
                ₹{job.rate.toLocaleString("en-IN")}{wageSuffix(job.wageType)}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

function Empty({ icon, title, desc, colors }: { icon: string; title: string; desc: string; colors: ReturnType<typeof useColors> }) {
  return (
    <View style={styles.emptyState}>
      <Feather name={icon as never} size={40} color={colors.mutedForeground} />
      <Text style={[styles.emptyTitle, { color: colors.foreground }]}>{title}</Text>
      <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>{desc}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1, gap: 12 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  tabRow: { flexDirection: "row", borderRadius: 10, padding: 3 },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: "center" },
  tabText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  appCard: {
    borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 10,
    shadowColor: "#000", shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 3, elevation: 1,
  },
  appHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  appAvatar: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  appAvatarText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  appInfo: { flex: 1, gap: 2 },
  appTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  appCompany: { fontSize: 12, fontFamily: "Inter_400Regular" },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  appFooter: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderTopWidth: 1, paddingTop: 10 },
  salary: { fontSize: 15, fontFamily: "Inter_700Bold" },
  withdraw: { fontSize: 13, fontFamily: "Inter_500Medium" },
  acceptedActions: { flexDirection: "row", gap: 8, marginTop: 10 },
  smallBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 38, borderRadius: 9, borderWidth: 1.5 },
  smallBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  emptyState: { alignItems: "center", paddingVertical: 64, gap: 12 },
  emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  emptyDesc: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20, paddingHorizontal: 20 },
});
