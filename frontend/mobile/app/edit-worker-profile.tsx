import { Feather } from "@expo/vector-icons";
import {
  useListLocalities,
  useListTrades,
  useSetAvailability,
  useSubmitVerification,
  useUpsertWorkerProfile,
} from "@workspace/api-client-react";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useToast } from "@/context/ToastContext";
import { useColors } from "@/hooks/useColors";

const WAGE_TYPES = ["daily", "monthly", "piece"] as const;
const LANGS = [
  { code: "te", label: "తెలుగు" },
  { code: "hi", label: "हिंदी" },
  { code: "ur", label: "اردو" },
  { code: "en", label: "English" },
  { code: "ta", label: "தமிழ்" },
  { code: "kn", label: "ಕನ್ನಡ" },
];

/** "bar_bender" -> "Bar Bender" (until localized trade labels exist). */
const prettyTrade = (code: string) =>
  code.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function EditWorkerProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();

  const tradesQuery = useListTrades();
  const localitiesQuery = useListLocalities({ city: "Hyderabad" });
  const upsertProfile = useUpsertWorkerProfile();
  const setAvailability = useSetAvailability();
  const submitVerification = useSubmitVerification();

  const [name, setName] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [experience, setExperience] = useState("");
  const [tradeIds, setTradeIds] = useState<string[]>([]);
  const [wageType, setWageType] = useState<(typeof WAGE_TYPES)[number]>("daily");
  const [dayRate, setDayRate] = useState("");
  const [langs, setLangs] = useState<string[]>(["te"]);
  const [localityId, setLocalityId] = useState<string | null>(null);
  const [available, setAvailable] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [aadhaar, setAadhaar] = useState("");
  const [upiVpa, setUpiVpa] = useState("");
  const [saving, setSaving] = useState(false);

  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) setPhotoUri(res.assets[0].uri);
  };

  const enableAvailability = async (value: boolean) => {
    setAvailable(value);
    if (!value) return;
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      showToast("Location permission needed to show you nearby jobs", "error");
      return;
    }
    const pos = await Location.getCurrentPositionAsync({});
    setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
  };

  const save = async () => {
    if (!name.trim()) {
      showToast("Please enter your name", "error");
      return;
    }
    if (tradeIds.length === 0) {
      showToast("Select at least one trade", "error");
      return;
    }
    setSaving(true);
    try {
      await upsertProfile.mutateAsync({
        data: {
          name: name.trim(),
          experienceYears: Number(experience) || 0,
          languages: langs,
          defaultWageType: wageType,
          expectedDayRate: dayRate ? Number(dayRate) : undefined,
          upiVpa: upiVpa.trim() || undefined,
          homeLocalityId: localityId ?? undefined,
          // Only send http(s) URLs; local device URIs are preview-only until
          // Cloudinary is configured (see /uploads).
          photoUrl: photoUri?.startsWith("http") ? photoUri : undefined,
          skills: tradeIds.map((tradeId, i) => ({
            tradeId,
            isPrimary: i === 0,
            wageType,
            rate: dayRate ? Number(dayRate) : undefined,
          })),
        },
      });

      await setAvailability.mutateAsync({
        data: {
          isAvailable: available,
          lat: coords?.lat,
          lng: coords?.lng,
        },
      });

      if (/^\d{12}$/.test(aadhaar)) {
        await submitVerification.mutateAsync({ data: { aadhaarNumber: aadhaar } });
      }

      showToast("Profile saved", "success");
      router.back();
    } catch {
      showToast("Couldn't save. Please try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  const trades = tradesQuery.data ?? [];
  const localities = localitiesQuery.data ?? [];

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
        <Text style={[styles.title, { color: colors.foreground }]}>Edit Profile</Text>
      </View>

      <TouchableOpacity style={styles.photoRow} onPress={pickPhoto} activeOpacity={0.8}>
        <View style={[styles.avatar, { backgroundColor: colors.muted }]}>
          {photoUri ? (
            <Image source={{ uri: photoUri }} style={styles.avatarImg} />
          ) : (
            <Feather name="camera" size={22} color={colors.mutedForeground} />
          )}
        </View>
        <Text style={[styles.photoText, { color: colors.primary }]}>
          {photoUri ? "Change photo" : "Add photo"}
        </Text>
      </TouchableOpacity>

      <Field label="Full name" colors={colors}>
        <TextInput
          style={[styles.input, inputColors(colors)]}
          value={name}
          onChangeText={setName}
          placeholder="Your name"
          placeholderTextColor={colors.mutedForeground}
        />
      </Field>

      <Field label="Years of experience" colors={colors}>
        <TextInput
          style={[styles.input, inputColors(colors)]}
          value={experience}
          onChangeText={(v) => setExperience(v.replace(/[^0-9]/g, "").slice(0, 2))}
          placeholder="0"
          placeholderTextColor={colors.mutedForeground}
          keyboardType="number-pad"
        />
      </Field>

      <Field label="Your trades (first = primary)" colors={colors}>
        {tradesQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <View style={styles.chips}>
            {trades.map((tr) => {
              const on = tradeIds.includes(tr.id);
              return (
                <Chip
                  key={tr.id}
                  label={prettyTrade(tr.code)}
                  active={on}
                  colors={colors}
                  onPress={() => setTradeIds((l) => toggle(l, tr.id))}
                />
              );
            })}
          </View>
        )}
      </Field>

      <Field label="Wage type" colors={colors}>
        <View style={styles.chips}>
          {WAGE_TYPES.map((w) => (
            <Chip
              key={w}
              label={w}
              active={wageType === w}
              colors={colors}
              onPress={() => setWageType(w)}
            />
          ))}
        </View>
      </Field>

      <Field label="Expected day rate (₹)" colors={colors}>
        <TextInput
          style={[styles.input, inputColors(colors)]}
          value={dayRate}
          onChangeText={(v) => setDayRate(v.replace(/[^0-9]/g, "").slice(0, 5))}
          placeholder="900"
          placeholderTextColor={colors.mutedForeground}
          keyboardType="number-pad"
        />
      </Field>

      <Field label="Languages" colors={colors}>
        <View style={styles.chips}>
          {LANGS.map((l) => (
            <Chip
              key={l.code}
              label={l.label}
              active={langs.includes(l.code)}
              colors={colors}
              onPress={() => setLangs((cur) => toggle(cur, l.code))}
            />
          ))}
        </View>
      </Field>

      <Field label="Home locality" colors={colors}>
        {localitiesQuery.isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <View style={styles.chips}>
            {localities.map((loc) => (
              <Chip
                key={loc.id}
                label={loc.name}
                active={localityId === loc.id}
                colors={colors}
                onPress={() => setLocalityId(loc.id)}
              />
            ))}
          </View>
        )}
      </Field>

      <View style={[styles.availRow, { borderColor: colors.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.availTitle, { color: colors.foreground }]}>Available for work now</Text>
          <Text style={[styles.availSub, { color: colors.mutedForeground }]}>
            {coords ? "Location captured — you'll appear on the nearby board" : "Turns on the labour-adda board"}
          </Text>
        </View>
        <Switch value={available} onValueChange={enableAvailability} />
      </View>

      <Field label="UPI ID (for receiving pay)" colors={colors}>
        <TextInput
          style={[styles.input, inputColors(colors)]}
          value={upiVpa}
          onChangeText={setUpiVpa}
          placeholder="name@okhdfcbank"
          placeholderTextColor={colors.mutedForeground}
          autoCapitalize="none"
        />
      </Field>

      <Field label="Aadhaar (optional, 12 digits)" colors={colors}>
        <TextInput
          style={[styles.input, inputColors(colors)]}
          value={aadhaar}
          onChangeText={(v) => setAadhaar(v.replace(/[^0-9]/g, "").slice(0, 12))}
          placeholder="Verify to earn a trust badge"
          placeholderTextColor={colors.mutedForeground}
          keyboardType="number-pad"
        />
      </Field>

      <TouchableOpacity
        style={[styles.saveBtn, { backgroundColor: colors.primary }]}
        onPress={save}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.saveBtnText}>Save profile</Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

type Colors = ReturnType<typeof useColors>;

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

function Chip({
  label,
  active,
  colors,
  onPress,
}: {
  label: string;
  active: boolean;
  colors: Colors;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.chip,
        {
          backgroundColor: active ? colors.primary : colors.card,
          borderColor: active ? colors.primary : colors.border,
        },
      ]}
    >
      <Text style={{ color: active ? "#fff" : colors.foreground, fontFamily: "Inter_500Medium", fontSize: 13, textTransform: "capitalize" }}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20 },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  photoRow: { alignItems: "center", gap: 8, marginBottom: 20 },
  avatar: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  avatarImg: { width: 84, height: 84 },
  photoText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  field: { marginBottom: 18 },
  label: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 8 },
  input: {
    height: 50, borderRadius: 12, borderWidth: 1.5, paddingHorizontal: 14,
    fontSize: 16, fontFamily: "Inter_500Medium",
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1.5 },
  availRow: {
    flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1.5,
    borderRadius: 14, padding: 14, marginBottom: 18,
  },
  availTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold" },
  availSub: { fontSize: 12, fontFamily: "Inter_400Regular", marginTop: 2 },
  saveBtn: { height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center", marginTop: 8 },
  saveBtnText: { color: "#fff", fontSize: 17, fontFamily: "Inter_700Bold" },
});
