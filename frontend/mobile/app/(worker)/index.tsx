import { Feather } from "@expo/vector-icons";
import {
  useApplyToJob,
  useGetNearbyJobs,
  useListNotifications,
  useListTrades,
  useMarkAllNotificationsRead,
  useSaveJob,
  type NearbyJob,
} from "@workspace/api-client-react";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CategoryPill } from "@/components/CategoryPill";
import { JobCard } from "@/components/JobCard";
import { NotificationSheet } from "@/components/NotificationSheet";
import { SectionHeader } from "@/components/SectionHeader";
import { useToast } from "@/context/ToastContext";
import { track } from "@/lib/analytics";
import type { Job } from "@/data/mockData";
import { useColors } from "@/hooks/useColors";
import { useTranslation } from "@/hooks/useTranslation";

// Default map center when location permission is unavailable (Hyderabad).
const HYDERABAD = { lat: 17.44, lng: 78.4 };

const prettyTrade = (code: string) =>
  code.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

const NOTIF_STYLE: Record<string, { icon: string; iconColor: string; iconBg: string }> = {
  hire_confirmation: { icon: "check-circle", iconColor: "#16A34A", iconBg: "#F0FDF4" },
  application_update: { icon: "file-text", iconColor: "#2563EB", iconBg: "#EFF6FF" },
  job_alert: { icon: "zap", iconColor: "#F97316", iconBg: "#FFF7ED" },
  payment: { icon: "credit-card", iconColor: "#7C3AED", iconBg: "#F5F3FF" },
};

const relTime = (iso: string | Date) => {
  const secs = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (secs < 60) return "just now";
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
};

const daysSince = (iso: string | Date) => {
  const then = new Date(iso).getTime();
  return Math.max(0, Math.floor((Date.now() - then) / 86_400_000));
};

/** Adapt an API NearbyJob into the shape the JobCard component renders. */
function toCardJob(n: NearbyJob): Job {
  return {
    id: n.id,
    title: n.title,
    skill: prettyTrade(n.tradeCode ?? ""),
    contractorName: n.contractorCompany ?? n.contractorName ?? "Contractor",
    location: `${n.localityName ?? n.address ?? "Nearby"} · ${n.distanceKm} km`,
    city: "Hyderabad",
    salary: n.rate,
    salaryType: n.wageType === "monthly" ? "month" : "day",
    postedDaysAgo: daysSince(n.createdAt),
    isVerified: Boolean(n.contractorVerified),
    isUrgent: n.urgency === "urgent",
    workers: n.workersNeeded,
    duration: n.durationDays ? `${n.durationDays} days` : "Flexible",
  };
}

export default function WorkerHomeScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();

  const [coords, setCoords] = useState(HYDERABAD);
  const [areaLabel, setAreaLabel] = useState("Hyderabad");
  const [tradeId, setTradeId] = useState<string | null>(null);
  const [showNotifs, setShowNotifs] = useState(false);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;

  const tradesQuery = useListTrades();
  const nearbyQuery = useGetNearbyJobs({
    lat: coords.lat,
    lng: coords.lng,
    radiusKm: 10,
    ...(tradeId ? { tradeId } : {}),
    limit: 30,
  });
  const applyMutation = useApplyToJob();
  const saveMutation = useSaveJob();
  const notifQuery = useListNotifications();
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = (notifQuery.data ?? []).map((n) => {
    const s = NOTIF_STYLE[n.type] ?? { icon: "bell", iconColor: colors.primary, iconBg: colors.muted };
    return {
      id: n.id,
      icon: s.icon,
      iconColor: s.iconColor,
      iconBg: s.iconBg,
      title: n.title,
      body: n.body ?? "",
      time: relTime(n.createdAt),
      isRead: n.isRead,
    };
  });
  const unreadCount = (notifQuery.data ?? []).filter((n) => !n.isRead).length;

  const openNotifs = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowNotifs(true);
    if (unreadCount > 0) {
      markAllRead.mutateAsync().then(() => notifQuery.refetch());
    }
  };

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getCurrentPositionAsync({});
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setAreaLabel("Near you");
    })();
  }, []);

  const jobs = nearbyQuery.data ?? [];
  const urgent = jobs.filter((j) => j.urgency === "urgent");

  const handleApply = async (job: Job) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    try {
      await applyMutation.mutateAsync({ id: job.id });
      track("applied", { jobId: job.id });
      showToast("Application sent ✓", "success");
    } catch {
      showToast("Already applied or couldn't apply", "error");
    }
  };

  const handleSave = async (job: Job) => {
    try {
      await saveMutation.mutateAsync({ id: job.id });
      showToast("Saved", "success");
    } catch {
      showToast("Couldn't save", "error");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient colors={["#F97316", "#EA6C00"]} style={[styles.header, { paddingTop: topPadding + 12 }]}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.greeting}>Good morning 👋</Text>
            <Text style={styles.workerName}>{t("jobsNearYou")}</Text>
          </View>
          <TouchableOpacity style={styles.notifBtn} onPress={openNotifs}>
            <Feather name="bell" size={20} color="#fff" />
            {unreadCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.locationRow}>
          <Feather name="map-pin" size={13} color="#ffffffcc" />
          <Text style={styles.locationText}>{areaLabel} · within 10 km</Text>
        </View>

        <TouchableOpacity
          style={styles.searchBox}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.navigate("/(worker)/search");
          }}
        >
          <Feather name="search" size={16} color="#94a3b8" />
          <Text style={styles.searchPlaceholder}>{t("searchJobs")}</Text>
          <Feather name="mic" size={16} color="#94a3b8" />
        </TouchableOpacity>
      </LinearGradient>

      <ScrollView contentContainerStyle={{ paddingBottom: bottomPadding }} showsVerticalScrollIndicator={false}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll} contentContainerStyle={styles.categoryContent}>
          <CategoryPill label="All" isSelected={tradeId === null} onPress={() => setTradeId(null)} />
          {(tradesQuery.data ?? []).map((tr) => (
            <CategoryPill
              key={tr.id}
              label={prettyTrade(tr.code)}
              isSelected={tradeId === tr.id}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setTradeId(tr.id);
              }}
            />
          ))}
        </ScrollView>

        {nearbyQuery.isLoading ? (
          <View style={styles.section}>
            {[0, 1, 2].map((i) => (
              <View key={i} style={[styles.skeleton, { backgroundColor: colors.muted }]} />
            ))}
          </View>
        ) : jobs.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="inbox" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No jobs nearby yet. Check back soon.
            </Text>
          </View>
        ) : (
          <>
            {urgent.length > 0 && (
              <View style={styles.section}>
                <SectionHeader title={`🔥 ${t("urgent")} Hiring`} seeAllLabel={t("seeAll")} onSeeAll={() => router.navigate("/(worker)/search")} />
                {urgent.slice(0, 2).map((j) => (
                  <JobCard key={j.id} job={toCardJob(j)} onApply={handleApply} onSave={handleSave} />
                ))}
              </View>
            )}
            <View style={styles.section}>
              <SectionHeader title={t("jobsNearYou")} seeAllLabel={t("seeAll")} onSeeAll={() => router.navigate("/(worker)/search")} />
              {jobs.map((j) => (
                <JobCard key={j.id} job={toCardJob(j)} onApply={handleApply} onSave={handleSave} />
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <NotificationSheet
        visible={showNotifs}
        onClose={() => setShowNotifs(false)}
        notifications={notifications}
        role="worker"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  headerTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  greeting: { fontSize: 13, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  workerName: { fontSize: 20, color: "#fff", fontFamily: "Inter_700Bold" },
  notifBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center" },
  notifBadge: {
    position: "absolute", top: 6, right: 6, minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: "#DC2626", alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "#F97316",
  },
  notifBadgeText: { fontSize: 9, color: "#fff", fontFamily: "Inter_700Bold" },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 14 },
  locationText: { fontSize: 13, color: "#ffffffcc", fontFamily: "Inter_400Regular", flex: 1 },
  searchBox: { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", borderRadius: 14, paddingHorizontal: 14, height: 48, gap: 10 },
  searchPlaceholder: { flex: 1, fontSize: 14, color: "#94a3b8", fontFamily: "Inter_400Regular" },
  categoryScroll: { marginTop: 16 },
  categoryContent: { paddingHorizontal: 20, paddingVertical: 4 },
  section: { paddingHorizontal: 20, marginTop: 20 },
  skeleton: { height: 150, borderRadius: 16, marginBottom: 12, opacity: 0.5 },
  empty: { alignItems: "center", gap: 12, paddingHorizontal: 40, paddingVertical: 60 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium", textAlign: "center" },
});
