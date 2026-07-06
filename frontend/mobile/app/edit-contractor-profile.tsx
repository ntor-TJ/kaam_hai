import { Feather } from "@expo/vector-icons";
import {
  useListLocalities,
  useUpsertContractorProfile,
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

type Colors = ReturnType<typeof useColors>;

export default function EditContractorProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();

  const localitiesQuery = useListLocalities({ city: "Hyderabad" });
  const upsert = useUpsertContractorProfile();

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [gst, setGst] = useState("");
  const [officeLocalityId, setOfficeLocalityId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;
  const localities = localitiesQuery.data ?? [];

  const save = async () => {
    if (!name.trim()) {
      showToast("Please enter your name", "error");
      return;
    }
    setSaving(true);
    try {
      await upsert.mutateAsync({
        data: {
          name: name.trim(),
          company: company.trim() || undefined,
          gstNumber: gst.trim() || undefined,
          officeLocalityId: officeLocalityId ?? undefined,
        },
      });
      showToast("Profile saved", "success");
      router.back();
    } catch {
      showToast("Couldn't save. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: topPadding, paddingBottom: insets.bottom + 40 }]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>Company Profile</Text>
      </View>

      <Field label="Your name" colors={colors}>
        <TextInput
          style={[styles.input, inputColors(colors)]}
          value={name}
          onChangeText={setName}
          placeholder="Contact person name"
          placeholderTextColor={colors.mutedForeground}
        />
      </Field>

      <Field label="Company name" colors={colors}>
        <TextInput
          style={[styles.input, inputColors(colors)]}
          value={company}
          onChangeText={setCompany}
          placeholder="e.g. Sri Constructions"
          placeholderTextColor={colors.mutedForeground}
        />
      </Field>

      <Field label="GST number (for verified badge)" colors={colors}>
        <TextInput
          style={[styles.input, inputColors(colors)]}
          value={gst}
          onChangeText={(v) => setGst(v.toUpperCase().slice(0, 15))}
          placeholder="36ABCDE1234F1Z5"
          placeholderTextColor={colors.mutedForeground}
          autoCapitalize="characters"
        />
      </Field>

      <Field label="Office locality" colors={colors}>
        {localitiesQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <View style={styles.chips}>
            {localities.map((loc) => {
              const on = officeLocalityId === loc.id;
              return (
                <TouchableOpacity
                  key={loc.id}
                  onPress={() => setOfficeLocalityId(loc.id)}
                  activeOpacity={0.8}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: on ? colors.primary : colors.card,
                      borderColor: on ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: on ? "#fff" : colors.foreground, fontFamily: "Inter_500Medium", fontSize: 13 }}>
                    {loc.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </Field>

      <TouchableOpacity
        style={[styles.saveBtn, { backgroundColor: colors.primary }]}
        onPress={save}
        disabled={saving}
      >
        {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save profile</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const inputColors = (c: Colors) => ({
  color: c.foreground,
  borderColor: c.border,
  backgroundColor: c.card,
});

function Field({
  label,
  colors,
  children,
}: {
  label: string;
  colors: Colors;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20 },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  field: { marginBottom: 18 },
  label: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 8 },
  input: {
    height: 50, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 14,
    fontSize: 16, fontFamily: "Inter_500Medium",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1.5 },
  saveBtn: { height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center", marginTop: 8 },
  saveBtnText: { color: "#fff", fontSize: 17, fontFamily: "Inter_700Bold" },
});
