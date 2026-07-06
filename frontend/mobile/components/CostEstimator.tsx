import { Feather } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";

const PROJECT_TYPES = ["Apartment", "Villa", "Row House", "Commercial", "Renovation", "Office"];
const QUALITY = ["Basic", "Standard", "Premium"];

const RATE_PER_SQFT: Record<string, Record<string, number>> = {
  Apartment: { Basic: 1600, Standard: 2200, Premium: 3200 },
  Villa: { Basic: 1800, Standard: 2600, Premium: 4000 },
  "Row House": { Basic: 1500, Standard: 2000, Premium: 3000 },
  Commercial: { Basic: 1400, Standard: 2000, Premium: 3000 },
  Renovation: { Basic: 800, Standard: 1200, Premium: 1800 },
  Office: { Basic: 1500, Standard: 2100, Premium: 3200 },
};

function formatCrore(n: number): string {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(2)} Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)} L`;
  return `₹${n.toLocaleString("en-IN")}`;
}

interface CostEstimatorProps {
  visible: boolean;
  onClose: () => void;
}

export function CostEstimator({ visible, onClose }: CostEstimatorProps) {
  const colors = useColors();
  const [projectType, setProjectType] = useState("Apartment");
  const [quality, setQuality] = useState("Standard");
  const [area, setArea] = useState("");
  const [estimated, setEstimated] = useState<number | null>(null);

  const calculate = () => {
    const sqft = parseFloat(area);
    if (!sqft || sqft <= 0) return;
    const rate = RATE_PER_SQFT[projectType]?.[quality] ?? 2000;
    setEstimated(Math.round(sqft * rate));
  };

  const reset = () => {
    setArea("");
    setEstimated(null);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose} />
      <SafeAreaView style={[styles.sheet, { backgroundColor: colors.card }]}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: colors.foreground }]}>AI Cost Estimator</Text>
              <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                Instant construction cost estimate
              </Text>
            </View>
            <View style={[styles.aiBadge, { backgroundColor: "#16A34A15" }]}>
              <Feather name="cpu" size={14} color="#16A34A" />
              <Text style={styles.aiBadgeText}>AI</Text>
            </View>
          </View>

          <View style={styles.body}>
            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.foreground }]}>Project Type</Text>
              <View style={styles.chipGrid}>
                {PROJECT_TYPES.map((pt) => (
                  <TouchableOpacity
                    key={pt}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: projectType === pt ? "#16A34A" : colors.muted,
                        borderColor: projectType === pt ? "#16A34A" : colors.border,
                      },
                    ]}
                    onPress={() => { setProjectType(pt); setEstimated(null); }}
                  >
                    <Text style={[styles.chipText, { color: projectType === pt ? "#fff" : colors.foreground }]}>
                      {pt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.foreground }]}>Quality</Text>
              <View style={styles.chipRow}>
                {QUALITY.map((q) => (
                  <TouchableOpacity
                    key={q}
                    style={[
                      styles.qualityChip,
                      {
                        backgroundColor: quality === q ? "#16A34A" : colors.muted,
                        borderColor: quality === q ? "#16A34A" : colors.border,
                      },
                    ]}
                    onPress={() => { setQuality(q); setEstimated(null); }}
                  >
                    <Text style={[styles.chipText, { color: quality === q ? "#fff" : colors.foreground }]}>{q}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={[styles.label, { color: colors.foreground }]}>Built-up Area (sq ft)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.foreground }]}
                value={area}
                onChangeText={(v) => { setArea(v); setEstimated(null); }}
                placeholder="e.g. 1200"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="numeric"
              />
            </View>

            {estimated !== null && (
              <View style={[styles.resultCard, { backgroundColor: "#16A34A08", borderColor: "#16A34A" }]}>
                <Text style={[styles.resultLabel, { color: colors.mutedForeground }]}>Estimated Cost</Text>
                <Text style={styles.resultValue}>{formatCrore(estimated)}</Text>
                <View style={styles.rangeRow}>
                  <View style={[styles.rangeItem, { backgroundColor: "#F0FDF4" }]}>
                    <Text style={styles.rangeLabel}>Low Estimate</Text>
                    <Text style={[styles.rangeValue, { color: "#16A34A" }]}>{formatCrore(estimated * 0.85)}</Text>
                  </View>
                  <View style={[styles.rangeItem, { backgroundColor: "#FFF7ED" }]}>
                    <Text style={styles.rangeLabel}>High Estimate</Text>
                    <Text style={[styles.rangeValue, { color: "#F97316" }]}>{formatCrore(estimated * 1.15)}</Text>
                  </View>
                </View>
                <Text style={[styles.disclaimer, { color: colors.mutedForeground }]}>
                  * Estimate based on current market rates in Indian metros. Actual costs may vary by location, material costs, and contractor rates.
                </Text>
              </View>
            )}

            <View style={styles.btnRow}>
              {estimated !== null ? (
                <TouchableOpacity style={[styles.resetBtn, { borderColor: colors.border }]} onPress={reset}>
                  <Text style={[styles.resetText, { color: colors.mutedForeground }]}>Reset</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                style={[styles.calcBtn, { backgroundColor: "#16A34A", flex: estimated !== null ? 1 : undefined, width: estimated === null ? "100%" : undefined }]}
                onPress={calculate}
              >
                <Feather name="cpu" size={16} color="#fff" />
                <Text style={styles.calcBtnText}>Calculate Estimate</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    maxHeight: "88%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 16,
  },
  handle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginTop: 12 },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    padding: 20,
    paddingBottom: 0,
  },
  title: { fontSize: 18, fontFamily: "Inter_700Bold" },
  subtitle: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2 },
  aiBadge: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, gap: 4 },
  aiBadgeText: { fontSize: 12, fontFamily: "Inter_700Bold", color: "#16A34A" },
  body: { padding: 20, gap: 16 },
  field: { gap: 8 },
  label: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5 },
  chipRow: { flexDirection: "row", gap: 8 },
  qualityChip: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, alignItems: "center" },
  chipText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  input: {
    height: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14,
    fontSize: 16, fontFamily: "Inter_400Regular",
  },
  resultCard: {
    borderRadius: 16, borderWidth: 1.5, padding: 16, gap: 10,
  },
  resultLabel: { fontSize: 12, fontFamily: "Inter_400Regular" },
  resultValue: { fontSize: 32, fontFamily: "Inter_700Bold", color: "#16A34A" },
  rangeRow: { flexDirection: "row", gap: 8 },
  rangeItem: { flex: 1, padding: 10, borderRadius: 10, gap: 3 },
  rangeLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: "#64748B" },
  rangeValue: { fontSize: 14, fontFamily: "Inter_700Bold" },
  disclaimer: { fontSize: 11, fontFamily: "Inter_400Regular", lineHeight: 16 },
  btnRow: { flexDirection: "row", gap: 10 },
  resetBtn: { paddingHorizontal: 16, height: 50, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  resetText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  calcBtn: { height: 50, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 20 },
  calcBtnText: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" },
});
