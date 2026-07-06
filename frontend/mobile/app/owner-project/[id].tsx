import { Feather } from "@expo/vector-icons";
import {
  useListProjectQuotations,
  useUpdateQuotationStatus,
} from "@workspace/api-client-react";
import { useLocalSearchParams, useRouter } from "expo-router";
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

const rupees = (paise: number) => `₹${Math.round(paise / 100).toLocaleString("en-IN")}`;

const STATUS_COLOR: Record<string, string> = {
  accepted: "#16A34A",
  rejected: "#DC2626",
  submitted: "#B45309",
};

export default function OwnerProjectScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();
  const params = useLocalSearchParams<{ id: string; title?: string }>();

  const quotesQuery = useListProjectQuotations(params.id);
  const updateStatus = useUpdateQuotationStatus();

  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;
  const quotes = quotesQuery.data ?? [];

  const decide = async (id: string, status: "accepted" | "rejected") => {
    try {
      await updateStatus.mutateAsync({ id, data: { status } });
      showToast(status === "accepted" ? "Contractor hired 🎉" : "Quote rejected", status === "accepted" ? "success" : "info");
      quotesQuery.refetch();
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
          <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>{params.title || "Quotations"}</Text>
        </View>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Compare quotes and award the project</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
        {quotesQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : quotes.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="file-text" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No quotations yet.</Text>
          </View>
        ) : (
          quotes.map((q) => (
            <View key={q.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.company, { color: colors.foreground }]} numberOfLines={1}>
                    {q.contractorCompany ?? q.contractorName ?? "Contractor"}
                  </Text>
                  <Text style={[styles.meta, { color: colors.mutedForeground }]}>
                    ⭐ {(q.contractorRating ?? 0).toFixed(1)}{q.contractorVerified ? " · Verified" : ""}
                  </Text>
                </View>
                <Text style={[styles.status, { color: STATUS_COLOR[q.status] ?? colors.mutedForeground }]}>{q.status}</Text>
              </View>

              <Text style={[styles.amount, { color: colors.primary }]}>{rupees(q.amountPaise)}</Text>
              <Text style={[styles.detail, { color: colors.mutedForeground }]}>
                {q.timelineDays ? `${q.timelineDays} days` : "Timeline —"}{q.notes ? ` · ${q.notes}` : ""}
              </Text>

              {q.status === "submitted" && (
                <View style={styles.actions}>
                  <TouchableOpacity style={[styles.btn, { borderColor: colors.border }]} onPress={() => decide(q.id, "rejected")} disabled={updateStatus.isPending}>
                    <Text style={[styles.btnText, { color: colors.mutedForeground }]}>Reject</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.btn, { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={() => decide(q.id, "accepted")} disabled={updateStatus.isPending}>
                    <Text style={[styles.btnText, { color: "#fff" }]}>Award project</Text>
                  </TouchableOpacity>
                </View>
              )}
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
  title: { fontSize: 20, fontFamily: "Inter_700Bold", flex: 1 },
  subtitle: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 4, marginLeft: 36 },
  card: { borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 12 },
  rowBetween: { flexDirection: "row", alignItems: "center" },
  company: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  meta: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 1 },
  status: { fontSize: 12, fontFamily: "Inter_600SemiBold", textTransform: "capitalize" },
  amount: { fontSize: 24, fontFamily: "Inter_700Bold", marginTop: 10 },
  detail: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  actions: { flexDirection: "row", gap: 10, marginTop: 14 },
  btn: { flex: 1, alignItems: "center", justifyContent: "center", height: 42, borderRadius: 10, borderWidth: 1.5 },
  btnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  empty: { alignItems: "center", gap: 12, paddingVertical: 60 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
