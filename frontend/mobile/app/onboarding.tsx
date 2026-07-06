import { Feather } from "@expo/vector-icons";
import { useRequestOtp, useVerifyOtp } from "@workspace/api-client-react";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp, type Language } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useColors } from "@/hooks/useColors";
import { useTranslation } from "@/hooks/useTranslation";

const { width } = Dimensions.get("window");

// Hyderabad-first ordering: Telugu, Hindi and Urdu lead; English is fallback.
const LANGUAGES: { code: Language; name: string; native: string }[] = [
  { code: "te", name: "Telugu", native: "తెలుగు" },
  { code: "hi", name: "Hindi", native: "हिंदी" },
  { code: "ur", name: "Urdu", native: "اردو" },
  { code: "en", name: "English", native: "English" },
  { code: "ta", name: "Tamil", native: "தமிழ்" },
  { code: "kn", name: "Kannada", native: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", native: "മലയാളം" },
  { code: "mr", name: "Marathi", native: "मराठी" },
];

const ROLE_META = [
  { id: "worker" as const, icon: "tool", color: "#F97316", bg: "#FFF7ED" },
  { id: "contractor" as const, icon: "briefcase", color: "#1E3A8A", bg: "#EFF6FF" },
  { id: "owner" as const, icon: "home", color: "#16A34A", bg: "#F0FDF4" },
];

type Role = "worker" | "contractor" | "owner";
type Step = "language" | "role" | "phone" | "otp";

export default function OnboardingScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { setRole, setLanguage, language } = useApp();
  const { login } = useAuth();
  const { showToast } = useToast();

  const [step, setStep] = useState<Step>("language");
  const [selectedLang, setSelectedLang] = useState<Language>(language);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const requestOtp = useRequestOtp();
  const verifyOtp = useVerifyOtp();

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const e164 = `+91${phone}`;

  const handleLanguageContinue = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await setLanguage(selectedLang);
    setStep("role");
  };

  const handleRoleContinue = () => {
    if (!selectedRole) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setError(null);
    setStep("phone");
  };

  const handleSendOtp = async () => {
    if (phone.length !== 10 || !selectedRole) {
      setError("Enter a valid 10-digit mobile number.");
      return;
    }
    setError(null);
    try {
      const res = await requestOtp.mutateAsync({
        data: { phone: e164, role: selectedRole },
      });
      // In dev the server returns the code so we can autofill it.
      const devCode = (res as { devCode?: string }).devCode;
      if (devCode) setCode(devCode);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      showToast(`Code sent to +91 ${phone}`, "success");
      setStep("otp");
    } catch {
      const msg = "Couldn't send the code. Please try again.";
      setError(msg);
      showToast(msg, "error");
    }
  };

  const handleVerify = async () => {
    if (code.length < 4 || !selectedRole) {
      setError("Enter the code we sent you.");
      return;
    }
    setError(null);
    try {
      const result = await verifyOtp.mutateAsync({
        data: { phone: e164, role: selectedRole, code },
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await setRole(result.user.role as Role);
      await login(result);
      showToast(result.isNewUser ? "Welcome to Kaam Hai!" : "Signed in", "success");
      const r = result.user.role;
      if (r === "worker") router.replace("/(worker)");
      else if (r === "contractor") router.replace("/(contractor)");
      else router.replace("/(owner)");
    } catch {
      const msg = "Incorrect or expired code. Please try again.";
      setError(msg);
      showToast(msg, "error");
    }
  };

  const roleLabels: Record<Role, { title: string; desc: string }> = {
    worker: { title: t("worker"), desc: t("workerDesc") },
    contractor: { title: t("contractor"), desc: t("contractorDesc") },
    owner: { title: t("buildingOwner"), desc: t("ownerDesc") },
  };

  const scroll = (children: React.ReactNode) => (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, { paddingTop: topPadding + 20 }]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );

  const backButton = (onPress: () => void) => (
    <TouchableOpacity
      style={styles.backBtn}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <Feather name="arrow-left" size={20} color={colors.foreground} />
    </TouchableOpacity>
  );

  const errorText = error ? (
    <Text style={styles.errorText}>{error}</Text>
  ) : null;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {step === "language" &&
        scroll(
          <>
            <View style={styles.logoRow}>
              <View style={[styles.logoIcon, { backgroundColor: colors.primary }]}>
                <Feather name="tool" size={24} color="#fff" />
              </View>
              <Text style={[styles.logoText, { color: colors.foreground }]}>Kaam Hai</Text>
            </View>

            <Text style={[styles.heading, { color: colors.foreground }]}>
              {t("selectLanguage")}
            </Text>
            <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
              మీ భాషను ఎంచుకోండి • अपनी भाषा चुनें • اپنی زبان منتخب کریں
            </Text>

            <View style={styles.langGrid}>
              {LANGUAGES.map((lang) => {
                const isSelected = selectedLang === lang.code;
                return (
                  <TouchableOpacity
                    key={lang.code}
                    style={[
                      styles.langBtn,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.card,
                        borderColor: isSelected ? colors.primary : colors.border,
                      },
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setSelectedLang(lang.code);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.langNative, { color: isSelected ? "#fff" : colors.foreground }]}>
                      {lang.native}
                    </Text>
                    <Text style={[styles.langName, { color: isSelected ? "#ffffff99" : colors.mutedForeground }]}>
                      {lang.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[styles.ctaBtn, { backgroundColor: colors.primary }]}
              onPress={handleLanguageContinue}
            >
              <Text style={styles.ctaBtnText}>{t("continue")}</Text>
              <Feather name="arrow-right" size={18} color="#fff" />
            </TouchableOpacity>
          </>,
        )}

      {step === "role" &&
        scroll(
          <>
            {backButton(() => setStep("language"))}
            <View style={styles.stepIndicator}>
              <View style={[styles.stepDot, { backgroundColor: colors.primary }]} />
              <View style={[styles.stepDot, { backgroundColor: colors.muted }]} />
              <View style={[styles.stepDot, { backgroundColor: colors.muted }]} />
            </View>

            <Text style={[styles.heading, { color: colors.foreground, marginTop: 12 }]}>
              {t("iAmA")}
            </Text>
            <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
              {t("chooseRoleDesc")}
            </Text>

            <View style={styles.roleList}>
              {ROLE_META.map((role) => {
                const isSelected = selectedRole === role.id;
                const labels = roleLabels[role.id];
                return (
                  <TouchableOpacity
                    key={role.id}
                    style={[
                      styles.roleCard,
                      {
                        backgroundColor: isSelected ? role.color : colors.card,
                        borderColor: isSelected ? role.color : colors.border,
                      },
                    ]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                      setSelectedRole(role.id);
                    }}
                    activeOpacity={0.9}
                  >
                    <View style={[
                      styles.roleIconBox,
                      { backgroundColor: isSelected ? "rgba(255,255,255,0.25)" : role.bg },
                    ]}>
                      <Feather name={role.icon as any} size={28} color={isSelected ? "#fff" : role.color} />
                    </View>
                    <View style={styles.roleInfo}>
                      <Text style={[styles.roleTitle, { color: isSelected ? "#fff" : colors.foreground }]}>
                        {labels.title}
                      </Text>
                      <Text style={[styles.roleDesc, { color: isSelected ? "#ffffffaa" : colors.mutedForeground }]}>
                        {labels.desc}
                      </Text>
                    </View>
                    {isSelected && <Feather name="check-circle" size={22} color="#fff" />}
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[styles.ctaBtn, { backgroundColor: selectedRole ? colors.primary : colors.muted }]}
              onPress={handleRoleContinue}
              disabled={!selectedRole}
            >
              <Text style={[styles.ctaBtnText, { color: selectedRole ? "#fff" : colors.mutedForeground }]}>
                {t("continue")}
              </Text>
              <Feather name="arrow-right" size={18} color={selectedRole ? "#fff" : colors.mutedForeground} />
            </TouchableOpacity>
          </>,
        )}

      {step === "phone" &&
        scroll(
          <>
            {backButton(() => setStep("role"))}
            <View style={styles.stepIndicator}>
              <View style={[styles.stepDot, { backgroundColor: colors.primary }]} />
              <View style={[styles.stepDot, { backgroundColor: colors.primary }]} />
              <View style={[styles.stepDot, { backgroundColor: colors.muted }]} />
            </View>

            <Text style={[styles.heading, { color: colors.foreground, marginTop: 12 }]}>
              Enter your mobile number
            </Text>
            <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
              We'll send a one-time code to verify it.
            </Text>

            <View style={[styles.phoneRow, { borderColor: colors.border, backgroundColor: colors.card }]}>
              <Text style={[styles.phonePrefix, { color: colors.foreground }]}>+91</Text>
              <TextInput
                style={[styles.phoneInput, { color: colors.foreground }]}
                value={phone}
                onChangeText={(v) => setPhone(v.replace(/[^0-9]/g, "").slice(0, 10))}
                placeholder="98765 43210"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="phone-pad"
                maxLength={10}
                autoFocus
              />
            </View>
            {errorText}

            <TouchableOpacity
              style={[styles.ctaBtn, { backgroundColor: phone.length === 10 ? colors.primary : colors.muted }]}
              onPress={handleSendOtp}
              disabled={phone.length !== 10 || requestOtp.isPending}
            >
              {requestOtp.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={[styles.ctaBtnText, { color: phone.length === 10 ? "#fff" : colors.mutedForeground }]}>
                    Send code
                  </Text>
                  <Feather name="arrow-right" size={18} color={phone.length === 10 ? "#fff" : colors.mutedForeground} />
                </>
              )}
            </TouchableOpacity>
          </>,
        )}

      {step === "otp" &&
        scroll(
          <>
            {backButton(() => setStep("phone"))}
            <View style={styles.stepIndicator}>
              <View style={[styles.stepDot, { backgroundColor: colors.primary }]} />
              <View style={[styles.stepDot, { backgroundColor: colors.primary }]} />
              <View style={[styles.stepDot, { backgroundColor: colors.primary }]} />
            </View>

            <Text style={[styles.heading, { color: colors.foreground, marginTop: 12 }]}>
              Enter the code
            </Text>
            <Text style={[styles.subheading, { color: colors.mutedForeground }]}>
              Sent to +91 {phone}.{" "}
              <Text style={{ color: colors.primary }} onPress={() => setStep("phone")}>
                Change
              </Text>
            </Text>

            <TextInput
              style={[styles.otpInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
              value={code}
              onChangeText={(v) => setCode(v.replace(/[^0-9]/g, "").slice(0, 6))}
              placeholder="123456"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
            />
            {errorText}

            <TouchableOpacity
              style={[styles.ctaBtn, { backgroundColor: code.length >= 4 ? colors.primary : colors.muted }]}
              onPress={handleVerify}
              disabled={code.length < 4 || verifyOtp.isPending}
            >
              {verifyOtp.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Text style={[styles.ctaBtnText, { color: code.length >= 4 ? "#fff" : colors.mutedForeground }]}>
                    Verify & continue
                  </Text>
                  <Feather name="check" size={18} color={code.length >= 4 ? "#fff" : colors.mutedForeground} />
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={handleSendOtp} disabled={requestOtp.isPending}>
              <Text style={[styles.resend, { color: colors.mutedForeground }]}>
                Didn't get it? Resend code
              </Text>
            </TouchableOpacity>

            <Text style={[styles.disclaimer, { color: colors.mutedForeground }]}>
              By continuing you agree to our Terms of Service & Privacy Policy
            </Text>
          </>,
        )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 24, paddingBottom: 40 },
  logoRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 32 },
  logoIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  logoText: { fontSize: 22, fontFamily: "Inter_700Bold" },
  heading: { fontSize: 28, fontFamily: "Inter_700Bold", marginBottom: 4, lineHeight: 34 },
  subheading: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 28 },
  langGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 32 },
  langBtn: { width: (width - 58) / 2, borderRadius: 14, borderWidth: 1.5, padding: 14 },
  langNative: { fontSize: 17, fontFamily: "Inter_600SemiBold", marginBottom: 2 },
  langName: { fontSize: 12, fontFamily: "Inter_400Regular" },
  ctaBtn: {
    height: 56, borderRadius: 16, flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 16,
  },
  ctaBtnText: { fontSize: 17, fontFamily: "Inter_700Bold", color: "#fff" },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  stepIndicator: { flexDirection: "row", gap: 6, marginBottom: 4 },
  stepDot: { width: 24, height: 4, borderRadius: 2 },
  roleList: { gap: 12, marginBottom: 28 },
  roleCard: {
    flexDirection: "row", alignItems: "center", borderRadius: 18,
    borderWidth: 1.5, padding: 16, gap: 14,
  },
  roleIconBox: { width: 60, height: 60, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  roleInfo: { flex: 1, gap: 4 },
  roleTitle: { fontSize: 18, fontFamily: "Inter_700Bold" },
  roleDesc: { fontSize: 12, fontFamily: "Inter_400Regular", lineHeight: 17 },
  phoneRow: {
    flexDirection: "row", alignItems: "center", height: 56, borderRadius: 16,
    borderWidth: 1.5, paddingHorizontal: 16, gap: 10, marginBottom: 16,
  },
  phonePrefix: { fontSize: 17, fontFamily: "Inter_600SemiBold" },
  phoneInput: { flex: 1, fontSize: 17, fontFamily: "Inter_600SemiBold", letterSpacing: 1 },
  otpInput: {
    height: 64, borderRadius: 16, borderWidth: 1.5, paddingHorizontal: 16,
    fontSize: 24, fontFamily: "Inter_700Bold", letterSpacing: 8, textAlign: "center", marginBottom: 16,
  },
  resend: { fontSize: 14, fontFamily: "Inter_500Medium", textAlign: "center", marginBottom: 24 },
  errorText: { color: "#DC2626", fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 16, marginTop: -4 },
  disclaimer: { fontSize: 11, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 16 },
});
