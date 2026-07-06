import { Feather } from "@expo/vector-icons";
import { useSearchContractors } from "@workspace/api-client-react";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";

const RATING_FILTERS = [
  { label: "Any", value: undefined },
  { label: "4★+", value: 4 },
  { label: "4.5★+", value: 4.5 },
] as const;

export default function OwnerSearchScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [minRating, setMinRating] = useState<number | undefined>(undefined);
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const search = useSearchContractors({
    ...(minRating !== undefined ? { minRating } : {}),
    ...(verifiedOnly ? { verifiedOnly: true } : {}),
  });

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;

  const q = query.trim().toLowerCase();
  const results = (search.data ?? []).filter(
    (c) => !q || c.name.toLowerCase().includes(q) || (c.company ?? "").toLowerCase().includes(q),
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Find contractors</Text>
        <View style={[styles.searchBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Feather name="search" size={16} color={colors.mutedForeground} />
          <TextInput
            style={{ flex: 1, color: colors.foreground, fontFamily: "Inter_400Regular", paddingVertical: 8 }}
            value={query}
            onChangeText={setQuery}
            placeholder="Search by name or company…"
            placeholderTextColor={colors.mutedForeground}
          />
        </View>
        <View style={styles.filters}>
          {RATING_FILTERS.map((f) => {
            const on = minRating === f.value;
            return (
              <TouchableOpacity key={f.label} style={[styles.chip, { backgroundColor: on ? colors.primary : colors.background, borderColor: on ? colors.primary : colors.border }]} onPress={() => setMinRating(f.value)}>
                <Text style={{ color: on ? "#fff" : colors.foreground, fontFamily: "Inter_500Medium", fontSize: 13 }}>{f.label}</Text>
              </TouchableOpacity>
            );
          })}
          <TouchableOpacity style={[styles.chip, { backgroundColor: verifiedOnly ? "#16A34A" : colors.background, borderColor: verifiedOnly ? "#16A34A" : colors.border }]} onPress={() => setVerifiedOnly((v) => !v)}>
            <Feather name="check-circle" size={13} color={verifiedOnly ? "#fff" : colors.mutedForeground} />
            <Text style={{ color: verifiedOnly ? "#fff" : colors.foreground, fontFamily: "Inter_500Medium", fontSize: 13, marginLeft: 4 }}>Verified</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: bottomPadding }} showsVerticalScrollIndicator={false}>
        {search.isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : results.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="users" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No contractors match your filters.</Text>
          </View>
        ) : (
          results.map((c) => (
            <View key={c.userId} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.avatar, { backgroundColor: colors.primary + "20" }]}>
                <Text style={[styles.avatarText, { color: colors.primary }]}>{(c.company ?? c.name).charAt(0)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>{c.company ?? c.name}</Text>
                  {c.verified && <Feather name="check-circle" size={14} color="#16A34A" />}
                </View>
                <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {c.name} · ⭐ {c.ratingAvg.toFixed(1)} ({c.ratingCount}) · {c.projectsCompleted} projects
                </Text>
                {c.localityName ? <Text style={[styles.meta, { color: colors.mutedForeground }]}>{c.localityName}</Text> : null}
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
  header: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1, gap: 12 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1.5, borderRadius: 12, paddingHorizontal: 12 },
  filters: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18, borderWidth: 1.5 },
  card: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 10 },
  avatar: { width: 46, height: 46, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 18, fontFamily: "Inter_700Bold" },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  meta: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  empty: { alignItems: "center", gap: 12, paddingVertical: 60 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
