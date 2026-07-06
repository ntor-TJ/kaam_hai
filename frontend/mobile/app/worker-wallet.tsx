import { Feather } from "@expo/vector-icons";
import { useGetWallet, useListMyPayouts } from "@workspace/api-client-react";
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

const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

const ENTRY_LABEL: Record<string, string> = {
  credit: "Earnings",
  advance: "Advance",
  settlement: "Paid out",
  debit: "Deduction",
};

const PAYOUT_COLOR: Record<string, string> = {
  paid: "#16A34A",
  processing: "#B45309",
  pending: "#B45309",
  failed: "#DC2626",
};

export default function WorkerWalletScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const walletQuery = useGetWallet();
  const payoutsQuery = useListMyPayouts();

  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;
  const wallet = walletQuery.data;
  const payouts = payoutsQuery.data ?? [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: topPadding, paddingBottom: insets.bottom + 40 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.foreground }]}>Wallet</Text>
        </View>

        <View style={[styles.balanceCard, { backgroundColor: colors.primary }]}>
          <Text style={styles.balanceLabel}>Payable balance</Text>
          {walletQuery.isLoading ? (
            <ActivityIndicator color="#fff" style={{ marginTop: 8 }} />
          ) : (
            <Text style={styles.balanceValue}>{rupees(wallet?.balancePaise ?? 0)}</Text>
          )}
          <Text style={styles.balanceHint}>Settled weekly to your UPI</Text>
        </View>

        <Text style={[styles.section, { color: colors.foreground }]}>Recent payouts</Text>
        {payoutsQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : payouts.length === 0 ? (
          <Text style={[styles.muted, { color: colors.mutedForeground }]}>No payouts yet.</Text>
        ) : (
          payouts.map((p) => (
            <View key={p.id} style={[styles.payoutRow, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.payoutAmt, { color: colors.foreground }]}>{rupees(p.amountPaise)}</Text>
                <Text style={[styles.payoutSub, { color: colors.mutedForeground }]}>
                  {p.upiVpa ?? "UPI"} · {new Date(p.createdAt).toLocaleDateString("en-IN")}
                </Text>
              </View>
              <Text style={[styles.payoutStatus, { color: PAYOUT_COLOR[p.status] ?? colors.mutedForeground }]}>
                {p.status}
              </Text>
            </View>
          ))
        )}

        <Text style={[styles.section, { color: colors.foreground }]}>Ledger</Text>
        {walletQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (wallet?.entries.length ?? 0) === 0 ? (
          <Text style={[styles.muted, { color: colors.mutedForeground }]}>No transactions yet.</Text>
        ) : (
          wallet!.entries.map((e) => {
            const positive = e.amountPaise >= 0;
            return (
              <View key={e.id} style={[styles.ledgerRow, { borderBottomColor: colors.border }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.ledgerTitle, { color: colors.foreground }]}>
                    {ENTRY_LABEL[e.entryType] ?? e.entryType}
                  </Text>
                  <Text style={[styles.ledgerSub, { color: colors.mutedForeground }]} numberOfLines={1}>
                    {e.note ?? ""} · {new Date(e.createdAt).toLocaleDateString("en-IN")}
                  </Text>
                </View>
                <Text style={[styles.ledgerAmt, { color: positive ? "#16A34A" : colors.foreground }]}>
                  {positive ? "+" : "−"}{rupees(Math.abs(e.amountPaise))}
                </Text>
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
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  balanceCard: { borderRadius: 18, padding: 22, marginBottom: 24 },
  balanceLabel: { color: "#ffffffcc", fontSize: 13, fontFamily: "Inter_400Regular" },
  balanceValue: { color: "#fff", fontSize: 34, fontFamily: "Inter_700Bold", marginTop: 4 },
  balanceHint: { color: "#ffffffaa", fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 6 },
  section: { fontSize: 16, fontFamily: "Inter_700Bold", marginTop: 8, marginBottom: 12 },
  muted: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 16 },
  payoutRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1 },
  payoutAmt: { fontSize: 15, fontFamily: "Inter_700Bold" },
  payoutSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  payoutStatus: { fontSize: 12, fontFamily: "Inter_600SemiBold", textTransform: "capitalize" },
  ledgerRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1 },
  ledgerTitle: { fontSize: 14, fontFamily: "Inter_500Medium" },
  ledgerSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  ledgerAmt: { fontSize: 15, fontFamily: "Inter_700Bold" },
});
