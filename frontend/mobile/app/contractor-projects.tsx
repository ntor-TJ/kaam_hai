import { Feather } from "@expo/vector-icons";
import { useListOpenProjects, useSubmitQuotation } from "@workspace/api-client-react";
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

const lakhs = (paise?: number | null) => (paise ? `₹${(paise / 100 / 100000).toFixed(1)}L` : "—");

export default function ContractorProjectsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();

  const projectsQuery = useListOpenProjects();
  const submit = useSubmitQuotation();

  const [amount, setAmount] = useState<Record<string, string>>({});
  const [days, setDays] = useState<Record<string, string>>({});

  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;
  const projects = projectsQuery.data ?? [];

  const quote = async (projectId: string) => {
    const rupees = Number(amount[projectId]);
    if (!rupees || rupees <= 0) {
      showToast("Enter your quote amount (₹)", "error");
      return;
    }
    try {
      await submit.mutateAsync({
        id: projectId,
        data: { amountPaise: Math.round(rupees * 100), timelineDays: Number(days[projectId]) || undefined },
      });
      showToast("Quotation submitted ✓", "success");
      setAmount((s) => ({ ...s, [projectId]: "" }));
      setDays((s) => ({ ...s, [projectId]: "" }));
      projectsQuery.refetch();
    } catch {
      showToast("Couldn't submit quote", "error");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.foreground }]}>Projects to quote</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }}>
        {projectsQuery.isLoading ? (
          <ActivityIndicator color={colors.secondary} style={{ marginTop: 40 }} />
        ) : projects.length === 0 ? (
          <View style={styles.empty}>
            <Feather name="briefcase" size={40} color={colors.mutedForeground} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No open projects right now.</Text>
          </View>
        ) : (
          projects.map((p) => (
            <View key={p.id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.projTitle, { color: colors.foreground }]} numberOfLines={2}>{p.title}</Text>
              <Text style={[styles.projMeta, { color: colors.mutedForeground }]} numberOfLines={1}>
                {p.ownerName ?? "Owner"}{p.localityName ? ` · ${p.localityName}` : ""}
              </Text>
              <View style={styles.specs}>
                {p.builtUpAreaSqft ? <Text style={[styles.spec, { color: colors.mutedForeground }]}>{p.builtUpAreaSqft} sqft × {p.floors ?? 1}</Text> : null}
                {p.budgetPaise ? <Text style={[styles.spec, { color: colors.mutedForeground }]}>Budget ~{lakhs(p.budgetPaise)}</Text> : null}
                <Text style={[styles.spec, { color: colors.mutedForeground }]}>{p.quotationCount ?? 0} quotes</Text>
              </View>

              <View style={styles.quoteRow}>
                <View style={[styles.amt, { borderColor: colors.border, backgroundColor: colors.background }]}>
                  <Text style={{ color: colors.mutedForeground, fontFamily: "Inter_500Medium" }}>₹</Text>
                  <TextInput
                    style={{ flex: 1, color: colors.foreground, fontFamily: "Inter_500Medium", paddingVertical: 8 }}
                    value={amount[p.id] ?? ""}
                    onChangeText={(v) => setAmount((s) => ({ ...s, [p.id]: v.replace(/[^0-9]/g, "") }))}
                    placeholder="Quote amount"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={[styles.daysBox, { borderColor: colors.border, backgroundColor: colors.background }]}>
                  <TextInput
                    style={{ color: colors.foreground, fontFamily: "Inter_500Medium", paddingVertical: 8, textAlign: "center" }}
                    value={days[p.id] ?? ""}
                    onChangeText={(v) => setDays((s) => ({ ...s, [p.id]: v.replace(/[^0-9]/g, "") }))}
                    placeholder="days"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="number-pad"
                  />
                </View>
              </View>
              <TouchableOpacity style={[styles.submitBtn, { backgroundColor: colors.secondary }]} onPress={() => quote(p.id)} disabled={submit.isPending}>
                <Text style={styles.submitText}>Submit quotation</Text>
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
  card: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 12 },
  projTitle: { fontSize: 16, fontFamily: "Inter_600SemiBold" },
  projMeta: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  specs: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8, marginBottom: 12 },
  spec: { fontSize: 12, fontFamily: "Inter_500Medium" },
  quoteRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  amt: { flex: 1, flexDirection: "row", alignItems: "center", gap: 4, borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 12 },
  daysBox: { width: 72, borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 8 },
  submitBtn: { height: 42, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  submitText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
  empty: { alignItems: "center", gap: 12, paddingVertical: 60 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
