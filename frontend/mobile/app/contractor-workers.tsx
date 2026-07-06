import { Feather } from "@expo/vector-icons";
import { useGetNearbyWorkers } from "@workspace/api-client-react";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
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
import { useColors } from "@/hooks/useColors";

const HYDERABAD = { lat: 17.44, lng: 78.4 };
const prettyTrade = (code?: string | null) =>
  (code ?? "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function ContractorWorkersScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [coords, setCoords] = useState(HYDERABAD);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") return;
      const pos = await Location.getCurrentPositionAsync({});
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    })();
  }, []);

  const query = useGetNearbyWorkers({ lat: coords.lat, lng: coords.lng, radiusKm: 10, limit: 50 });
  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;
  const workers = query.data ?? [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.foreground }]}>Workers near me</Text>
        </View>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Available now within 10 km</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
        {query.isLoading ? (
          <ActivityIndicator color={colors.secondary} style={{ marginTop: 40 }} />
        ) : workers.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="users" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No available workers nearby right now. They mark availability at the adda each morning.
            </Text>
          </View>
        ) : (
          workers.map((w) => (
            <View key={w.userId} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={[styles.avatar, { backgroundColor: colors.secondary + "20" }]}>
                <Text style={[styles.avatarText, { color: colors.secondary }]}>{w.name.charAt(0)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>{w.name}</Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                  {prettyTrade(w.primaryTradeCode) || "Worker"} · {w.experienceYears} yrs · ⭐ {w.ratingAvg.toFixed(1)}
                </Text>
                <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                  {w.distanceKm} km away{w.expectedDayRate ? ` · ₹${w.expectedDayRate}/day` : ""}
                </Text>
              </View>
              <View style={[styles.availDot, { backgroundColor: "#16A34A" }]} />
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
  card: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 10 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 18, fontFamily: "Inter_700Bold" },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  meta: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  availDot: { width: 10, height: 10, borderRadius: 5 },
  empty: { alignItems: "center", gap: 12, paddingVertical: 60, paddingHorizontal: 20 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium", textAlign: "center", lineHeight: 20 },
});
