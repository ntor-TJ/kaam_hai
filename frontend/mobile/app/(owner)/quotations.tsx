import { Feather } from "@expo/vector-icons";
import { useListMyProjects } from "@workspace/api-client-react";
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
import { useColors } from "@/hooks/useColors";

const STATUS_COLOR: Record<string, string> = {
  planning: "#B45309",
  in_progress: "#2563EB",
  completed: "#16A34A",
  on_hold: "#6B7280",
};

export default function OwnerProjectsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const projectsQuery = useListMyProjects();

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;
  const projects = projectsQuery.data ?? [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: colors.foreground }]}>My Projects</Text>
          <TouchableOpacity style={[styles.newBtn, { backgroundColor: colors.primary }]} onPress={() => router.push("/owner-new-project")}>
            <Feather name="plus" size={16} color="#fff" />
            <Text style={styles.newText}>New</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: bottomPadding }} showsVerticalScrollIndicator={false}>
        {projectsQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : projects.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="home" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No projects yet</Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>Tap “New” to estimate a cost and post a project for contractor quotes.</Text>
          </View>
        ) : (
          projects.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => router.push({ pathname: "/owner-project/[id]", params: { id: p.id, title: p.title } })}
              activeOpacity={0.8}
            >
              <View style={styles.rowBetween}>
                <Text style={[styles.projTitle, { color: colors.foreground }]} numberOfLines={1}>{p.title}</Text>
                <Text style={[styles.status, { color: STATUS_COLOR[p.status] ?? colors.mutedForeground }]}>{p.status.replace("_", " ")}</Text>
              </View>
              <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                {p.localityName ?? "Hyderabad"}{p.builtUpAreaSqft ? ` · ${p.builtUpAreaSqft} sqft × ${p.floors ?? 1}` : ""}
              </Text>
              <View style={styles.footer}>
                <Text style={[styles.quotes, { color: colors.primary }]}>{p.quotationCount ?? 0} quotation(s)</Text>
                <Feather name="chevron-right" size={18} color={colors.mutedForeground} />
              </View>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  newBtn: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 14, height: 38, borderRadius: 19 },
  newText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  card: { borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 12 },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  projTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold", flex: 1 },
  status: { fontSize: 12, fontFamily: "Inter_600SemiBold", textTransform: "capitalize" },
  meta: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 4 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12 },
  quotes: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  empty: { alignItems: "center", gap: 10, paddingVertical: 60, paddingHorizontal: 20 },
  emptyTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20 },
});
