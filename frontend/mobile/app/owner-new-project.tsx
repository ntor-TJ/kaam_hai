import { Feather } from "@expo/vector-icons";
import { useCreateProject, useEstimateCost } from "@workspace/api-client-react";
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

type Finish = "basic" | "standard" | "premium";
const FINISHES: Finish[] = ["basic", "standard", "premium"];
const rupees = (n?: number) => `₹${(n ?? 0).toLocaleString("en-IN")}`;

export default function OwnerNewProjectScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();

  const estimateCost = useEstimateCost();
  const createProject = useCreateProject();

  const [title, setTitle] = useState("");
  const [area, setArea] = useState("");
  const [floors, setFloors] = useState("1");
  const [finish, setFinish] = useState<Finish>("standard");
  const [estimate, setEstimate] = useState<any>(null);

  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;

  const calculate = async () => {
    const sqft = Number(area);
    if (!sqft) {
      showToast("Enter built-up area", "error");
      return;
    }
    try {
      const res = await estimateCost.mutateAsync({
        data: { builtUpAreaSqft: sqft, floors: Number(floors) || 1, finishGrade: finish },
      });
      setEstimate(res);
    } catch {
      showToast("Couldn't estimate", "error");
    }
  };

  const save = async () => {
    if (!title.trim()) {
      showToast("Give your project a title", "error");
      return;
    }
    try {
      await createProject.mutateAsync({
        data: {
          title: title.trim(),
          builtUpAreaSqft: Number(area) || undefined,
          floors: Number(floors) || undefined,
          finishGrade: finish,
          budgetPaise: estimate ? estimate.estimatedCost * 100 : undefined,
        },
      });
      showToast("Project posted — contractors can now quote 🏗️", "success");
      router.back();
    } catch {
      showToast("Couldn't create project", "error");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: topPadding, paddingBottom: insets.bottom + 40 }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
            <Feather name="arrow-left" size={22} color={colors.foreground} />
          </TouchableOpacity>
          <Text style={[styles.title, { color: colors.foreground }]}>New Project</Text>
        </View>

        <Field label="Project title" colors={colors}>
          <TextInput style={[styles.input, ic(colors)]} value={title} onChangeText={setTitle} placeholder="e.g. G+1 house at Kukatpally" placeholderTextColor={colors.mutedForeground} />
        </Field>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Field label="Built-up area (sqft)" colors={colors}>
              <TextInput style={[styles.input, ic(colors)]} value={area} onChangeText={(v) => setArea(v.replace(/[^0-9]/g, ""))} placeholder="1200" placeholderTextColor={colors.mutedForeground} keyboardType="number-pad" />
            </Field>
          </View>
          <View style={{ width: 100 }}>
            <Field label="Floors" colors={colors}>
              <TextInput style={[styles.input, ic(colors)]} value={floors} onChangeText={(v) => setFloors(v.replace(/[^0-9]/g, ""))} placeholder="1" placeholderTextColor={colors.mutedForeground} keyboardType="number-pad" />
            </Field>
          </View>
        </View>

        <Field label="Finish grade" colors={colors}>
          <View style={styles.chips}>
            {FINISHES.map((f) => {
              const on = finish === f;
              return (
                <TouchableOpacity key={f} style={[styles.chip, { backgroundColor: on ? colors.primary : colors.card, borderColor: on ? colors.primary : colors.border }]} onPress={() => setFinish(f)}>
                  <Text style={{ color: on ? "#fff" : colors.foreground, fontFamily: "Inter_500Medium", fontSize: 13, textTransform: "capitalize" }}>{f}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Field>

        <TouchableOpacity style={[styles.calcBtn, { borderColor: colors.primary }]} onPress={calculate} disabled={estimateCost.isPending}>
          {estimateCost.isPending ? <ActivityIndicator color={colors.primary} /> : (
            <>
              <Feather name="cpu" size={16} color={colors.primary} />
              <Text style={[styles.calcText, { color: colors.primary }]}>Estimate cost with AI</Text>
            </>
          )}
        </TouchableOpacity>

        {estimate && (
          <View style={[styles.estimate, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.estTitle, { color: colors.mutedForeground }]}>Estimated cost ({estimate.totalAreaSqft} sqft)</Text>
            <Text style={[styles.estCost, { color: colors.foreground }]}>{rupees(estimate.budgetLow)} – {rupees(estimate.budgetHigh)}</Text>
            <Text style={[styles.estSub, { color: colors.mutedForeground }]}>~{estimate.timelineDays} days · {rupees(estimate.costPerSqft)}/sqft</Text>
            <View style={styles.matGrid}>
              <Mat label="Cement" value={`${estimate.materials.cementBags} bags`} colors={colors} />
              <Mat label="Steel" value={`${estimate.materials.steelKg} kg`} colors={colors} />
              <Mat label="Sand" value={`${estimate.materials.sandCft} cft`} colors={colors} />
              <Mat label="Aggregate" value={`${estimate.materials.aggregateCft} cft`} colors={colors} />
              <Mat label="Bricks" value={`${estimate.materials.bricks}`} colors={colors} />
              <Mat label="Crew" value={`${estimate.crew.mason}M · ${estimate.crew.helper}H`} colors={colors} />
            </View>
          </View>
        )}

        <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.primary }]} onPress={save} disabled={createProject.isPending}>
          {createProject.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Post project for quotes</Text>}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

type Colors = ReturnType<typeof useColors>;
const ic = (c: Colors) => ({ color: c.foreground, borderColor: c.border, backgroundColor: c.card });

function Field({ label, colors, children }: { label: string; colors: Colors; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
      {children}
    </View>
  );
}
function Mat({ label, value, colors }: { label: string; value: string; colors: Colors }) {
  return (
    <View style={styles.mat}>
      <Text style={[styles.matVal, { color: colors.foreground }]}>{value}</Text>
      <Text style={[styles.matLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  field: { marginBottom: 16 },
  label: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 8 },
  input: { height: 50, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 14, fontSize: 16, fontFamily: "Inter_500Medium" },
  row: { flexDirection: "row", gap: 12 },
  chips: { flexDirection: "row", gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, borderWidth: 1.5 },
  calcBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 48, borderRadius: 12, borderWidth: 1.5, marginTop: 4, marginBottom: 16 },
  calcText: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  estimate: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 20 },
  estTitle: { fontSize: 12, fontFamily: "Inter_400Regular" },
  estCost: { fontSize: 24, fontFamily: "Inter_700Bold", marginTop: 4 },
  estSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 2, marginBottom: 12 },
  matGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  mat: { width: "30%" },
  matVal: { fontSize: 15, fontFamily: "Inter_700Bold" },
  matLabel: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 1 },
  saveBtn: { height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  saveText: { color: "#fff", fontSize: 17, fontFamily: "Inter_700Bold" },
});
