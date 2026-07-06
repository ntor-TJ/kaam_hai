import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  CONTRACTOR_NOTIFICATIONS,
  NotificationSheet,
} from "@/components/NotificationSheet";
import { SectionHeader } from "@/components/SectionHeader";
import { StatCard } from "@/components/StatCard";
import { JOBS, WORKERS } from "@/data/mockData";
import { useColors } from "@/hooks/useColors";
import { useTranslation } from "@/hooks/useTranslation";

const CONTRACTOR_JOBS = JOBS.slice(0, 3);
const RECENT_WORKERS = WORKERS.slice(0, 3);

export default function ContractorDashboard() {
  const colors = useColors();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [showNotifs, setShowNotifs] = useState(false);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;
  const unreadCount = CONTRACTOR_NOTIFICATIONS.filter((n) => !n.isRead).length;

  const QUICK_ACTIONS = [
    {
      icon: "plus-circle",
      label: t("postJob"),
      color: "#F97316",
      bg: "#FFF7ED",
      onPress: () => router.navigate("/(contractor)/post-job"),
    },
    {
      icon: "search",
      label: t("searchWorkers"),
      color: "#2563EB",
      bg: "#EFF6FF",
      onPress: () => router.navigate("/(contractor)/workers"),
    },
    {
      icon: "bar-chart-2",
      label: "Analytics",
      color: "#16A34A",
      bg: "#F0FDF4",
      onPress: () => Alert.alert("Analytics", "Detailed analytics coming soon!"),
    },
    {
      icon: "credit-card",
      label: "Payments",
      color: "#7C3AED",
      bg: "#F5F3FF",
      onPress: () => Alert.alert("Payments", "Payment history and billing coming soon!"),
    },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12, backgroundColor: colors.secondary }]}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.greeting}>Welcome back</Text>
            <Text style={styles.contractorName}>Rajesh Builders</Text>
          </View>
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowNotifs(true);
            }}
          >
            <Feather name="bell" size={20} color="#fff" />
            {unreadCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
        <View style={styles.verifiedRow}>
          <Feather name="check-circle" size={13} color="#4ADE80" />
          <Text style={styles.verifiedText}>GST Verified · Licensed Contractor</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statsSection}>
          <View style={styles.statsRow}>
            <StatCard icon="briefcase" value="3" label={t("activeJobs")} color="#F97316" />
            <StatCard icon="users" value="24" label={t("applicationsStat")} color="#2563EB" />
            <StatCard icon="user-check" value="18" label={t("hired")} color="#16A34A" />
          </View>
        </View>

        <View style={styles.quickActions}>
          <SectionHeader title="Quick Actions" />
          <View style={styles.actionRow}>
            {QUICK_ACTIONS.map((action) => (
              <TouchableOpacity
                key={action.label}
                style={[styles.actionBtn, { backgroundColor: action.bg, borderColor: colors.border }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  action.onPress();
                }}
              >
                <Feather name={action.icon as any} size={22} color={action.color} />
                <Text style={[styles.actionLabel, { color: colors.foreground }]}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Active Job Postings"
            onSeeAll={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.navigate("/(contractor)/post-job");
            }}
            seeAllLabel="Manage"
          />
          {CONTRACTOR_JOBS.map((job) => (
            <TouchableOpacity
              key={job.id}
              style={[styles.jobRow, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                Alert.alert(job.title, `Location: ${job.city}\nSalary: ₹${job.salary}/${job.salaryType === "day" ? "day" : "mo"}\n\nApplications are being reviewed.`);
              }}
            >
              <View style={styles.jobRowLeft}>
                <Text style={[styles.jobRowTitle, { color: colors.foreground }]} numberOfLines={1}>
                  {job.title}
                </Text>
                <Text style={[styles.jobRowSub, { color: colors.mutedForeground }]}>
                  {job.city} · ₹{job.salary}/{job.salaryType === "day" ? "day" : "mo"}
                </Text>
              </View>
              <View style={styles.jobRowRight}>
                <View style={[styles.appCount, { backgroundColor: colors.accent }]}>
                  <Text style={[styles.appCountText, { color: colors.accentForeground }]}>
                    {Math.floor(Math.random() * 15) + 2} apps
                  </Text>
                </View>
                <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
              </View>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Recently Hired"
            onSeeAll={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.navigate("/(contractor)/workers");
            }}
            seeAllLabel={t("seeAll")}
          />
          {RECENT_WORKERS.map((w) => (
            <TouchableOpacity
              key={w.id}
              style={[styles.workerRow, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                Alert.alert(w.name, `Skill: ${w.skill}\nRating: ★${w.rating}\nCity: ${w.city}\nDaily Rate: ₹${w.dailyRate}`);
              }}
            >
              <View style={[styles.wAvatar, { backgroundColor: "#F9731622" }]}>
                <Text style={[styles.wAvatarText, { color: colors.primary }]}>{w.name.charAt(0)}</Text>
              </View>
              <View style={styles.wInfo}>
                <Text style={[styles.wName, { color: colors.foreground }]}>{w.name}</Text>
                <Text style={[styles.wSub, { color: colors.mutedForeground }]}>{w.skill} · {w.city}</Text>
              </View>
              <View style={[styles.wBadge, { backgroundColor: "#16A34A15" }]}>
                <Text style={[styles.wBadgeText, { color: "#16A34A" }]}>Active</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      <NotificationSheet
        visible={showNotifs}
        onClose={() => setShowNotifs(false)}
        notifications={CONTRACTOR_NOTIFICATIONS}
        role="contractor"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  headerTop: {
    flexDirection: "row", justifyContent: "space-between",
    alignItems: "center", marginBottom: 6,
  },
  greeting: { fontSize: 13, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  contractorName: { fontSize: 20, color: "#fff", fontFamily: "Inter_700Bold" },
  notifBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.15)",
    alignItems: "center", justifyContent: "center",
  },
  notifBadge: {
    position: "absolute", top: 6, right: 6,
    minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: "#F97316", alignItems: "center", justifyContent: "center",
    borderWidth: 1.5, borderColor: "#0F2444",
  },
  notifBadgeText: { fontSize: 9, color: "#fff", fontFamily: "Inter_700Bold" },
  verifiedRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  verifiedText: { fontSize: 12, color: "#ffffffaa", fontFamily: "Inter_400Regular" },
  statsSection: { padding: 20 },
  statsRow: { flexDirection: "row", gap: 10 },
  quickActions: { paddingHorizontal: 20, marginBottom: 20 },
  actionRow: { flexDirection: "row", gap: 10 },
  actionBtn: {
    flex: 1, borderRadius: 14, borderWidth: 1,
    paddingVertical: 14, alignItems: "center", gap: 6,
  },
  actionLabel: { fontSize: 11, fontFamily: "Inter_500Medium", textAlign: "center" },
  section: { paddingHorizontal: 20, marginBottom: 20 },
  jobRow: {
    flexDirection: "row", alignItems: "center", borderRadius: 12,
    borderWidth: 1, padding: 12, marginBottom: 8, gap: 10,
  },
  jobRowLeft: { flex: 1, gap: 3 },
  jobRowTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  jobRowSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  jobRowRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  appCount: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  appCountText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  workerRow: {
    flexDirection: "row", alignItems: "center", borderRadius: 12,
    borderWidth: 1, padding: 12, marginBottom: 8, gap: 10,
  },
  wAvatar: { width: 38, height: 38, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  wAvatarText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  wInfo: { flex: 1, gap: 2 },
  wName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  wSub: { fontSize: 12, fontFamily: "Inter_400Regular" },
  wBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  wBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
});
