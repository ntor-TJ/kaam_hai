import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { deleteMyAccount, exportMyData } from "@workspace/api-client-react";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { WORKERS } from "@/data/mockData";
import { useColors } from "@/hooks/useColors";
import { useTranslation } from "@/hooks/useTranslation";

const WORKER = WORKERS[0];

export default function WorkerProfileScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { setRole, language } = useApp();
  const { logout } = useAuth();
  const { showToast } = useToast();
  const [showLangPicker, setShowLangPicker] = useState(false);

  const handleExport = async () => {
    try {
      await exportMyData();
      showToast("Your data has been exported", "success");
    } catch {
      showToast("Export failed", "error");
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete account",
      "This permanently deletes your account and personal data (DPDP). This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try { await deleteMyAccount(); } catch {}
            await logout();
            await setRole(null);
            router.replace("/onboarding");
          },
        },
      ],
    );
  };

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;

  const LANG_LABELS: Record<string, string> = {
    en: "English", hi: "हिंदी", ml: "മലയാളം",
    ta: "தமிழ்", te: "తెలుగు", kn: "ಕನ್ನಡ", mr: "मराठी",
  };

  const handleSwitchRole = () => {
    Alert.alert("Switch Role", "Go back to role selection?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Switch",
        style: "destructive",
        onPress: async () => {
          await logout();
          await setRole(null);
          router.replace("/onboarding");
        },
      },
    ]);
  };

  const menuItems = [
    {
      icon: "edit-3",
      label: t("editProfile"),
      value: "",
      onPress: () => router.push("/edit-worker-profile"),
    },
    {
      icon: "clock",
      label: "Work & Earnings",
      value: "",
      onPress: () => router.push("/worker-attendance"),
    },
    {
      icon: "credit-card",
      label: "Wallet",
      value: "",
      onPress: () => router.push("/worker-wallet"),
    },
    {
      icon: "message-circle",
      label: "Messages",
      value: "",
      onPress: () => router.push("/messages"),
    },
    {
      icon: "globe",
      label: "Language",
      value: LANG_LABELS[language],
      onPress: () => setShowLangPicker(true),
    },
    {
      icon: "settings",
      label: t("myProfile") + " Settings",
      value: "",
      onPress: () => Alert.alert("Settings", "Account settings coming soon!"),
    },
    {
      icon: "shield",
      label: "Aadhaar Verification",
      value: "",
      onPress: () => router.push("/edit-worker-profile"),
    },
    {
      icon: "star",
      label: "My Reviews",
      value: "",
      onPress: () => Alert.alert("Reviews", "See all your reviews coming soon!"),
    },
    {
      icon: "help-circle",
      label: "Help & Support",
      value: "",
      onPress: () => Alert.alert("Support", "Contact us at support@kaamhai.in"),
    },
    {
      icon: "download",
      label: "Export my data",
      value: "",
      onPress: handleExport,
    },
    {
      icon: "trash-2",
      label: "Delete account",
      value: "",
      onPress: handleDeleteAccount,
    },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: bottomPadding }}
      showsVerticalScrollIndicator={false}
    >
      <LinearGradient
        colors={["#F97316", "#EA6C00"]}
        style={[styles.headerGrad, { paddingTop: topPadding + 12 }]}
      >
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>{t("myProfile")}</Text>
          <TouchableOpacity onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
            <Feather name="edit-2" size={18} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={styles.avatarSection}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarLetter}>{WORKER.name.charAt(0)}</Text>
          </View>
          <View style={styles.nameSection}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{WORKER.name}</Text>
              {WORKER.isVerified && <Feather name="check-circle" size={16} color="#fff" />}
            </View>
            <Text style={styles.skill}>{WORKER.skill}</Text>
            <View style={styles.locationRow}>
              <Feather name="map-pin" size={12} color="#ffffffcc" />
              <Text style={styles.location}>{WORKER.city}</Text>
            </View>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={styles.statVal}>{WORKER.jobsDone}</Text>
            <Text style={styles.statLbl}>{t("jobsDone")}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statVal}>★ {WORKER.rating}</Text>
            <Text style={styles.statLbl}>{WORKER.reviews} {t("reviews")}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statVal}>₹{WORKER.dailyRate}</Text>
            <Text style={styles.statLbl}>{t("dailyRate")}</Text>
          </View>
        </View>
      </LinearGradient>

      <View style={styles.body}>
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t("skills")}</Text>
          <View style={styles.tagRow}>
            {WORKER.skills.map((s) => (
              <View key={s} style={[styles.tag, { backgroundColor: colors.accent }]}>
                <Text style={[styles.tagText, { color: colors.accentForeground }]}>{s}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Details</Text>
          {[
            { icon: "briefcase", label: t("experience"), value: `${WORKER.experience} years` },
            { icon: "map-pin", label: "Location", value: `${WORKER.location}, ${WORKER.city}` },
            { icon: "message-circle", label: t("languages"), value: WORKER.languages.join(", ") },
            { icon: "check-circle", label: "Availability", value: WORKER.isAvailable ? t("available") : t("busy") },
          ].map((row) => (
            <View key={row.label} style={[styles.detailRow, { borderTopColor: colors.border }]}>
              <Feather name={row.icon as any} size={16} color={colors.primary} />
              <View style={styles.detailText}>
                <Text style={[styles.detailLabel, { color: colors.mutedForeground }]}>{row.label}</Text>
                <Text style={[styles.detailValue, { color: colors.foreground }]}>{row.value}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {menuItems.map((item, idx) => (
            <TouchableOpacity
              key={item.label}
              style={[styles.menuItem, { borderTopColor: colors.border, borderTopWidth: idx === 0 ? 0 : 1 }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                item.onPress();
              }}
            >
              <Feather name={item.icon as any} size={18} color={colors.mutedForeground} />
              <Text style={[styles.menuLabel, { color: colors.foreground }]}>{item.label}</Text>
              {item.value ? (
                <Text style={[styles.menuValue, { color: colors.primary }]}>{item.value}</Text>
              ) : null}
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={[styles.switchBtn, { borderColor: colors.border }]}
          onPress={handleSwitchRole}
        >
          <Feather name="repeat" size={16} color={colors.mutedForeground} />
          <Text style={[styles.switchBtnText, { color: colors.mutedForeground }]}>{t("switchRole")}</Text>
        </TouchableOpacity>
      </View>

      <LanguagePicker visible={showLangPicker} onClose={() => setShowLangPicker(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  headerGrad: { paddingHorizontal: 20, paddingBottom: 24 },
  headerTop: {
    flexDirection: "row", justifyContent: "space-between",
    alignItems: "center", marginBottom: 20,
  },
  headerTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: "#fff" },
  avatarSection: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 },
  avatarCircle: {
    width: 68, height: 68, borderRadius: 34,
    backgroundColor: "rgba(255,255,255,0.25)",
    alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: "rgba(255,255,255,0.5)",
  },
  avatarLetter: { fontSize: 28, fontFamily: "Inter_700Bold", color: "#fff" },
  nameSection: { gap: 3 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 20, fontFamily: "Inter_700Bold", color: "#fff" },
  skill: { fontSize: 14, color: "#ffffffcc", fontFamily: "Inter_500Medium" },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  location: { fontSize: 12, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  statsRow: {
    flexDirection: "row", backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 14, padding: 14,
  },
  statItem: { flex: 1, alignItems: "center" },
  statVal: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff", marginBottom: 2 },
  statLbl: { fontSize: 10, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  statDivider: { width: 1, backgroundColor: "rgba(255,255,255,0.3)" },
  body: { padding: 20, gap: 12 },
  section: { borderRadius: 16, borderWidth: 1, padding: 16 },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 10 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  tagText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  detailRow: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 10, borderTopWidth: 1, gap: 12,
  },
  detailText: { gap: 2 },
  detailLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  detailValue: { fontSize: 14, fontFamily: "Inter_500Medium" },
  menuItem: {
    flexDirection: "row", alignItems: "center",
    paddingVertical: 13, gap: 12,
  },
  menuLabel: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  menuValue: { fontSize: 13, fontFamily: "Inter_500Medium" },
  switchBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    borderWidth: 1, borderRadius: 14, paddingVertical: 14, gap: 8,
  },
  switchBtnText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
