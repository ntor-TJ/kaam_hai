import { Feather } from "@expo/vector-icons";
import { useGetRoster, useMarkAttendance } from "@workspace/api-client-react";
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

const STATUSES: { key: "full_day" | "half_day" | "overtime" | "absent"; label: string; color: string }[] = [
  { key: "full_day", label: "Full", color: "#16A34A" },
  { key: "half_day", label: "Half", color: "#B45309" },
  { key: "overtime", label: "OT", color: "#7C3AED" },
  { key: "absent", label: "Absent", color: "#DC2626" },
];

const timeOf = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "—";

export default function ContractorRosterScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();

  const rosterQuery = useGetRoster();
  const mark = useMarkAttendance();

  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;
  const entries = rosterQuery.data ?? [];

  const setStatus = async (id: string, status: "full_day" | "half_day" | "overtime" | "absent") => {
    try {
      await mark.mutateAsync({ id, data: { status } });
      showToast("Attendance updated", "success");
      rosterQuery.refetch();
    } catch {
      showToast("Couldn't update", "error");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.foreground }]}>Today's Roster</Text>
        </View>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Workers checked in across your sites
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
        {rosterQuery.isLoading ? (
          <ActivityIndicator color={colors.secondary} style={{ marginTop: 40 }} />
        ) : entries.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="clipboard" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No check-ins yet today.
            </Text>
          </View>
        ) : (
          entries.map((e) => (
            <View key={e.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.row}>
                <View style={[styles.avatar, { backgroundColor: colors.secondary + "20" }]}>
                  <Text style={[styles.avatarText, { color: colors.secondary }]}>{(e.worker?.name ?? "W").charAt(0)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>{e.worker?.name ?? "Worker"}</Text>
                  <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                    {e.jobTitle ?? "Job"} · in {timeOf(e.checkInAt)} · out {timeOf(e.checkOutAt)}
                  </Text>
                </View>
              </View>
              <View style={styles.statusRow}>
                {STATUSES.map((s) => {
                  const on = e.status === s.key;
                  return (
                    <TouchableOpacity
                      key={s.key}
                      style={[styles.statusChip, { backgroundColor: on ? s.color : "transparent", borderColor: on ? s.color : colors.border }]}
                      onPress={() => setStatus(e.id, s.key)}
                      disabled={mark.isPending}
                    >
                      <Text style={[styles.statusText, { color: on ? "#fff" : colors.mutedForeground }]}>{s.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  subtitle: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 4, marginLeft: 36 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 17, fontFamily: "Inter_700Bold" },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  meta: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  statusRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  statusChip: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: 9, borderWidth: 1.5 },
  statusText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  empty: { alignItems: "center", gap: 12, paddingVertical: 60 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
