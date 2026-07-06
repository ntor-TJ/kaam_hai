import { Feather } from "@expo/vector-icons";
import {
  useCreatePayout,
  useGiveAdvance,
  useListMyApplications,
} from "@workspace/api-client-react";
import { useRouter } from "expo-router";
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
import { useToast } from "@/context/ToastContext";
import { useColors } from "@/hooks/useColors";

interface WorkerRow {
  userId: string;
  name: string;
  primaryTradeCode?: string | null;
}

const prettyTrade = (code?: string | null) =>
  (code ?? "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function ContractorPaymentsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();

  const appsQuery = useListMyApplications();
  const giveAdvance = useGiveAdvance();
  const createPayout = useCreatePayout();

  const [amounts, setAmounts] = useState<Record<string, string>>({});

  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;

  // Hired workers (accepted), deduped.
  const map = new Map<string, WorkerRow>();
  for (const a of appsQuery.data ?? []) {
    if (a.status === "accepted" && a.worker) {
      map.set(a.worker.userId, {
        userId: a.worker.userId,
        name: a.worker.name,
        primaryTradeCode: a.worker.primaryTradeCode,
      });
    }
  }
  const workers = [...map.values()];

  const advance = async (workerId: string) => {
    const rupees = Number(amounts[workerId]);
    if (!rupees || rupees <= 0) {
      showToast("Enter an advance amount", "error");
      return;
    }
    try {
      await giveAdvance.mutateAsync({ workerId, data: { amountPaise: Math.round(rupees * 100) } });
      showToast(`₹${rupees} advance recorded`, "success");
      setAmounts((s) => ({ ...s, [workerId]: "" }));
    } catch {
      showToast("Couldn't record advance", "error");
    }
  };

  const settle = async (workerId: string) => {
    try {
      const res = await createPayout.mutateAsync({ data: { workerId } });
      showToast(`Paid ₹${Math.round(res.amountPaise / 100)} via UPI ✓`, "success");
    } catch (err: any) {
      showToast(err?.data?.message ?? "Nothing to settle yet", "info");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.foreground }]}>Payments</Text>
        </View>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Give advances (peshgi) and settle weekly wages via UPI
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
        {appsQuery.isLoading ? (
          <ActivityIndicator color={colors.secondary} style={{ marginTop: 40 }} />
        ) : workers.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="credit-card" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              No hired workers yet. Accept applicants to pay them here.
            </Text>
          </View>
        ) : (
          workers.map((w) => (
            <View key={w.userId} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.row}>
                <View style={[styles.avatar, { backgroundColor: colors.secondary + "20" }]}>
                  <Text style={[styles.avatarText, { color: colors.secondary }]}>{w.name.charAt(0)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: colors.foreground }]} numberOfLines={1}>{w.name}</Text>
                  <Text style={[styles.meta, { color: colors.mutedForeground }]} numberOfLines={1}>
                    {prettyTrade(w.primaryTradeCode) || "Worker"}
                  </Text>
                </View>
              </View>

              <View style={styles.advanceRow}>
                <View style={[styles.amtInput, { borderColor: colors.border, backgroundColor: colors.background }]}>
                  <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }}>₹</Text>
                  <TextInput
                    style={{ flex: 1, color: colors.foreground, fontFamily: "Inter_500Medium", paddingVertical: 8 }}
                    value={amounts[w.userId] ?? ""}
                    onChangeText={(v) => setAmounts((s) => ({ ...s, [w.userId]: v.replace(/[^0-9]/g, "") }))}
                    placeholder="Advance amount"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="number-pad"
                  />
                </View>
                <TouchableOpacity
                  style={[styles.advBtn, { borderColor: colors.border }]}
                  onPress={() => advance(w.userId)}
                  disabled={giveAdvance.isPending}
                >
                  <Text style={[styles.advText, { color: colors.foreground }]}>Give advance</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[styles.settleBtn, { backgroundColor: colors.secondary }]}
                onPress={() => settle(w.userId)}
                disabled={createPayout.isPending}
              >
                <Feather name="send" size={15} color="#fff" />
                <Text style={styles.settleText}>Settle pay (UPI)</Text>
              </TouchableOpacity>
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
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 17, fontFamily: "Inter_700Bold" },
  name: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  meta: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  advanceRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  amtInput: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12 },
  advBtn: { justifyContent: "center", paddingHorizontal: 14, borderRadius: 10, borderWidth: 1.5 },
  advText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
  settleBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 44, borderRadius: 10 },
  settleText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  empty: { alignItems: "center", gap: 12, paddingVertical: 60 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium", textAlign: "center" },
});
