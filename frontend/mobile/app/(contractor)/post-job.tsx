import { Feather } from "@expo/vector-icons";
import {
  useCreateJob,
  useListLocalities,
  useListTrades,
  type Locality,
} from "@workspace/api-client-react";
import * as Haptics from "expo-haptics";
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

const WAGE_OPTIONS: { key: "daily" | "monthly" | "piece"; label: string }[] = [
  { key: "daily", label: "Per Day" },
  { key: "monthly", label: "Per Month" },
  { key: "piece", label: "Piece" },
];
const WORKER_COUNTS: { label: string; value: number }[] = [
  { label: "1", value: 1 },
  { label: "2-3", value: 3 },
  { label: "4-5", value: 5 },
  { label: "6-10", value: 8 },
  { label: "10+", value: 15 },
];

const prettyTrade = (code: string) =>
  code.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function PostJobScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();

  const tradesQuery = useListTrades();
  const localitiesQuery = useListLocalities({ city: "Hyderabad" });
  const createJob = useCreateJob();

  const [title, setTitle] = useState("");
  const [tradeId, setTradeId] = useState<string | null>(null);
  const [locality, setLocality] = useState<Locality | null>(null);
  const [rate, setRate] = useState("");
  const [wageType, setWageType] = useState<"daily" | "monthly" | "piece">("daily");
  const [workerCount, setWorkerCount] = useState(1);
  const [duration, setDuration] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [description, setDescription] = useState("");

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;

  const reset = () => {
    setTitle("");
    setTradeId(null);
    setLocality(null);
    setRate("");
    setDuration("");
    setUrgent(false);
    setDescription("");
    setWorkerCount(1);
  };

  const handlePost = async () => {
    if (!title.trim() || !tradeId || !rate || !locality) {
      showToast("Fill title, trade, rate and area", "error");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const durationDays = parseInt(duration, 10);
    try {
      await createJob.mutateAsync({
        data: {
          title: title.trim(),
          tradeId,
          wageType,
          rate: Number(rate),
          workersNeeded: workerCount,
          localityId: locality.id,
          lat: locality.lat,
          lng: locality.lng,
          durationDays: Number.isFinite(durationDays) ? durationDays : undefined,
          urgency: urgent ? "urgent" : "normal",
          description: description.trim() || undefined,
        },
      });
      showToast("Job posted — workers nearby can see it now 🚀", "success");
      reset();
    } catch {
      showToast("Couldn't post the job. Please try again.", "error");
    }
  };

  const trades = tradesQuery.data ?? [];
  const localities = localitiesQuery.data ?? [];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Post a Job</Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          Reach available workers near your site instantly
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 20, paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: colors.foreground }]}>Job Title *</Text>
          <TextInput
            style={[styles.input, inputColors(colors)]}
            value={title}
            onChangeText={setTitle}
            placeholder="e.g. Senior Mason Required"
            placeholderTextColor={colors.mutedForeground}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: colors.foreground }]}>Trade Required *</Text>
          {tradesQuery.isLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.chipGrid}>
              {trades.map((tr) => {
                const on = tradeId === tr.id;
                return (
                  <TouchableOpacity
                    key={tr.id}
                    style={[styles.chip, { backgroundColor: on ? colors.primary : colors.card, borderColor: on ? colors.primary : colors.border }]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setTradeId(tr.id);
                    }}
                  >
                    <Text style={[styles.chipText, { color: on ? "#fff" : colors.foreground }]}>{prettyTrade(tr.code)}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: colors.foreground }]}>Site Area *</Text>
          {localitiesQuery.isLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <View style={styles.chipGrid}>
              {localities.map((loc) => {
                const on = locality?.id === loc.id;
                return (
                  <TouchableOpacity
                    key={loc.id}
                    style={[styles.chip, { backgroundColor: on ? colors.secondary : colors.card, borderColor: on ? colors.secondary : colors.border }]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setLocality(loc);
                    }}
                  >
                    <Text style={[styles.chipText, { color: on ? "#fff" : colors.foreground }]}>{loc.name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        <View style={styles.row}>
          <View style={[styles.fieldGroup, { flex: 1 }]}>
            <Text style={[styles.label, { color: colors.foreground }]}>Rate (₹) *</Text>
            <TextInput
              style={[styles.input, inputColors(colors)]}
              value={rate}
              onChangeText={(v) => setRate(v.replace(/[^0-9]/g, "").slice(0, 6))}
              placeholder="900"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="numeric"
            />
          </View>
          <View style={[styles.fieldGroup, { width: 130 }]}>
            <Text style={[styles.label, { color: colors.foreground }]}>Type</Text>
            <View style={styles.miniChips}>
              {WAGE_OPTIONS.map((w) => (
                <TouchableOpacity
                  key={w.key}
                  style={[styles.miniChip, { backgroundColor: wageType === w.key ? colors.primary : colors.card, borderColor: wageType === w.key ? colors.primary : colors.border }]}
                  onPress={() => setWageType(w.key)}
                >
                  <Text style={[styles.miniChipText, { color: wageType === w.key ? "#fff" : colors.foreground }]}>{w.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: colors.foreground }]}>Workers Needed</Text>
          <View style={styles.chipRow}>
            {WORKER_COUNTS.map((c) => {
              const on = workerCount === c.value;
              return (
                <TouchableOpacity
                  key={c.label}
                  style={[styles.countChip, { backgroundColor: on ? colors.primary : colors.card, borderColor: on ? colors.primary : colors.border }]}
                  onPress={() => setWorkerCount(c.value)}
                >
                  <Text style={[styles.chipText, { color: on ? "#fff" : colors.foreground }]}>{c.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: colors.foreground }]}>Duration (days)</Text>
          <TextInput
            style={[styles.input, inputColors(colors)]}
            value={duration}
            onChangeText={(v) => setDuration(v.replace(/[^0-9]/g, "").slice(0, 4))}
            placeholder="e.g. 30"
            placeholderTextColor={colors.mutedForeground}
            keyboardType="numeric"
          />
        </View>

        <TouchableOpacity
          style={[styles.urgentRow, { borderColor: urgent ? "#DC2626" : colors.border, backgroundColor: colors.card }]}
          onPress={() => setUrgent((u) => !u)}
          activeOpacity={0.8}
        >
          <Feather name="zap" size={16} color={urgent ? "#DC2626" : colors.mutedForeground} />
          <Text style={[styles.urgentText, { color: colors.foreground }]}>Mark as urgent hiring</Text>
          <View style={[styles.checkbox, { backgroundColor: urgent ? "#DC2626" : "transparent", borderColor: urgent ? "#DC2626" : colors.border }]}>
            {urgent && <Feather name="check" size={12} color="#fff" />}
          </View>
        </TouchableOpacity>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: colors.foreground }]}>Description</Text>
          <TextInput
            style={[styles.textArea, inputColors(colors)]}
            value={description}
            onChangeText={setDescription}
            placeholder="Site details, tools provided, timings…"
            placeholderTextColor={colors.mutedForeground}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>

        <TouchableOpacity
          style={[styles.postBtn, { backgroundColor: colors.secondary }]}
          onPress={handlePost}
          disabled={createJob.isPending}
        >
          {createJob.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Feather name="send" size={18} color="#fff" />
              <Text style={styles.postBtnText}>Post Job Now</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const inputColors = (c: ReturnType<typeof useColors>) => ({
  backgroundColor: c.card,
  borderColor: c.border,
  color: c.foreground,
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold", marginBottom: 2 },
  subtitle: { fontSize: 13, fontFamily: "Inter_400Regular" },
  fieldGroup: { marginBottom: 18 },
  label: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 8 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 14, fontFamily: "Inter_400Regular" },
  textArea: { borderRadius: 12, borderWidth: 1, padding: 14, fontSize: 14, fontFamily: "Inter_400Regular", minHeight: 100 },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  chipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  row: { flexDirection: "row", gap: 12 },
  miniChips: { gap: 6 },
  miniChip: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, alignItems: "center" },
  miniChipText: { fontSize: 11, fontFamily: "Inter_500Medium" },
  chipRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  countChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10, borderWidth: 1 },
  urgentRow: { flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1.5, borderRadius: 12, padding: 14, marginBottom: 18 },
  urgentText: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  postBtn: { height: 56, borderRadius: 16, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 8 },
  postBtnText: { fontSize: 17, fontFamily: "Inter_700Bold", color: "#fff" },
});
