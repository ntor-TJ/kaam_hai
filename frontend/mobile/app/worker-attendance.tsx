import { Feather } from "@expo/vector-icons";
import {
  useCheckIn,
  useCheckOut,
  useGetMyAttendance,
  useListMyApplications,
} from "@workspace/api-client-react";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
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

const STATUS_LABEL: Record<string, string> = {
  full_day: "Full day",
  half_day: "Half day",
  overtime: "Overtime",
  absent: "Absent",
};

export default function WorkerAttendanceScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();

  const appsQuery = useListMyApplications();
  const attQuery = useGetMyAttendance();
  const checkIn = useCheckIn();
  const checkOut = useCheckOut();

  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;

  // Jobs the worker was hired for (dedupe by job).
  const hired = new Map<string, { id: string; title: string; contractorName?: string | null }>();
  for (const a of appsQuery.data ?? []) {
    if (a.status === "accepted" && a.job) hired.set(a.job.id, {
      id: a.job.id,
      title: a.job.title,
      contractorName: a.job.contractorName,
    });
  }
  const hiredJobs = [...hired.values()];
  const att = attQuery.data;

  const withLocation = async (): Promise<{ lat: number; lng: number } | null> => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      showToast("Location permission needed to check in", "error");
      return null;
    }
    const pos = await Location.getCurrentPositionAsync({});
    return { lat: pos.coords.latitude, lng: pos.coords.longitude };
  };

  const doCheckIn = async (jobId: string) => {
    const loc = await withLocation();
    if (!loc) return;
    try {
      await checkIn.mutateAsync({ data: { jobId, lat: loc.lat, lng: loc.lng } });
      showToast("Checked in ✓", "success");
      attQuery.refetch();
    } catch (err: any) {
      showToast(err?.data?.message ?? "Couldn't check in", "error");
    }
  };

  const doCheckOut = async (jobId: string) => {
    try {
      await checkOut.mutateAsync({ data: { jobId } });
      showToast("Checked out ✓", "success");
      attQuery.refetch();
    } catch (err: any) {
      showToast(err?.data?.message ?? "Couldn't check out", "error");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: topPadding, paddingBottom: insets.bottom + 40 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.foreground }]}>Work & Earnings</Text>
        </View>

        {/* Earnings summary */}
        <View style={[styles.summary, { backgroundColor: colors.primary }]}>
          <View>
            <Text style={styles.summaryLabel}>Total earned</Text>
            <Text style={styles.summaryValue}>₹{(att?.summary.totalEarned ?? 0).toLocaleString("en-IN")}</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View>
            <Text style={styles.summaryLabel}>Days worked</Text>
            <Text style={styles.summaryValue}>{att?.summary.daysWorked ?? 0}</Text>
          </View>
        </View>

        {/* Today's hired jobs → check in/out */}
        <Text style={[styles.section, { color: colors.foreground }]}>Your jobs</Text>
        {appsQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : hiredJobs.length === 0 ? (
          <Text style={[styles.muted, { color: colors.mutedForeground }]}>
            No active jobs. Once a contractor hires you, check in here from the site.
          </Text>
        ) : (
          hiredJobs.map((job) => (
            <View key={job.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.jobTitle, { color: colors.foreground }]} numberOfLines={1}>{job.title}</Text>
              <Text style={[styles.jobSub, { color: colors.mutedForeground }]} numberOfLines={1}>{job.contractorName ?? "Contractor"}</Text>
              <View style={styles.actions}>
                <TouchableOpacity
                  style={[styles.btn, { backgroundColor: colors.primary }]}
                  onPress={() => doCheckIn(job.id)}
                  disabled={checkIn.isPending}
                >
                  <Feather name="log-in" size={15} color="#fff" />
                  <Text style={styles.btnText}>Check in</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.btn, styles.btnOutline, { borderColor: colors.border }]}
                  onPress={() => doCheckOut(job.id)}
                  disabled={checkOut.isPending}
                >
                  <Feather name="log-out" size={15} color={colors.foreground} />
                  <Text style={[styles.btnText, { color: colors.foreground }]}>Check out</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        {/* History */}
        <Text style={[styles.section, { color: colors.foreground }]}>History</Text>
        {attQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (att?.items.length ?? 0) === 0 ? (
          <Text style={[styles.muted, { color: colors.mutedForeground }]}>No attendance recorded yet.</Text>
        ) : (
          att!.items.map((it) => (
            <View key={it.id} style={[styles.histRow, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.histTitle, { color: colors.foreground }]} numberOfLines={1}>{it.jobTitle ?? "Job"}</Text>
                <Text style={[styles.histSub, { color: colors.mutedForeground }]}>
                  {it.workDate} · {STATUS_LABEL[it.status] ?? it.status}
                </Text>
              </View>
              <Text style={[styles.histEarned, { color: it.earned > 0 ? colors.primary : colors.mutedForeground }]}>
                ₹{it.earned.toLocaleString("en-IN")}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  summary: { flexDirection: "row", alignItems: "center", borderRadius: 18, padding: 20, gap: 20, marginBottom: 24 },
  summaryLabel: { color: "#ffffffcc", fontSize: 12, fontFamily: "Inter_400Regular" },
  summaryValue: { color: "#fff", fontSize: 24, fontFamily: "Inter_700Bold", marginTop: 2 },
  summaryDivider: { width: 1, height: 40, backgroundColor: "rgba(255,255,255,0.3)" },
  section: { fontSize: 16, fontFamily: "Inter_700Bold", marginTop: 8, marginBottom: 12 },
  muted: { fontSize: 14, fontFamily: "Inter_400Regular", lineHeight: 20, marginBottom: 16 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 12 },
  jobTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  jobSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  actions: { flexDirection: "row", gap: 10, marginTop: 12 },
  btn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 42, borderRadius: 10 },
  btnOutline: { backgroundColor: "transparent", borderWidth: 1.5 },
  btnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  histRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1 },
  histTitle: { fontSize: 14, fontFamily: "Inter_500Medium" },
  histSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  histEarned: { fontSize: 15, fontFamily: "Inter_700Bold" },
});
