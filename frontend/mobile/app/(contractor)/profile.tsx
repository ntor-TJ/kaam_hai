import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { deleteMyAccount, exportMyData } from "@workspace/api-client-react";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { CONTRACTORS } from "@/data/mockData";
import { useColors } from "@/hooks/useColors";
import { useTranslation } from "@/hooks/useTranslation";

const CONTRACTOR = CONTRACTORS[0];

const LANG_LABELS: Record<string, string> = {
  en: "English", hi: "हिंदी", ml: "മലയാളം",
  ta: "தமிழ்", te: "తెలుగు", kn: "ಕನ್ನಡ", mr: "मराठी",
};

export default function ContractorProfileScreen() {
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

  const handleSwitch = () => {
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
    { icon: "edit-3", label: t("editProfile"), value: "", onPress: () => router.push("/edit-contractor-profile") },
    { icon: "clipboard", label: "Attendance Roster", value: "", onPress: () => router.push("/contractor-roster") },
    { icon: "credit-card", label: "Payments", value: "", onPress: () => router.push("/contractor-payments") },
    { icon: "message-circle", label: "Messages", value: "", onPress: () => router.push("/messages") },
    { icon: "briefcase", label: "Projects to Quote", value: "", onPress: () => router.push("/contractor-projects") },
    { icon: "map-pin", label: "Workers Near Me", value: "", onPress: () => router.push("/contractor-workers") },
    { icon: "globe", label: "Language", value: LANG_LABELS[language], onPress: () => setShowLangPicker(true) },
    { icon: "settings", label: "Account Settings", value: "", onPress: () => Alert.alert("Settings", "Account settings coming soon!") },
    { icon: "file-text", label: "Subscription Plan", value: "Pro", onPress: () => Alert.alert("Plan", "Manage your subscription coming soon!") },
    { icon: "bar-chart-2", label: "Analytics", value: "", onPress: () => Alert.alert("Analytics", "Detailed analytics coming soon!") },
    { icon: "help-circle", label: "Help & Support", value: "", onPress: () => Alert.alert("Support", "Contact us at support@kaamhai.in") },
    { icon: "download", label: "Export my data", value: "", onPress: handleExport },
    { icon: "trash-2", label: "Delete account", value: "", onPress: handleDeleteAccount },
  ];

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ paddingBottom: bottomPadding }}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.header, { paddingTop: topPadding + 12, backgroundColor: colors.secondary }]}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>{t("myProfile")}</Text>
          <TouchableOpacity onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
            <Feather name="edit-2" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={styles.avatarRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{CONTRACTOR.company.charAt(0)}</Text>
          </View>
          <View style={styles.nameCol}>
            <View style={styles.nameRow}>
              <Text style={styles.companyName}>{CONTRACTOR.company}</Text>
              {CONTRACTOR.isVerified && <Feather name="check-circle" size={15} color="#4ADE80" />}
            </View>
            <Text style={styles.ownerName}>{CONTRACTOR.name}</Text>
            <View style={styles.cityRow}>
              <Feather name="map-pin" size={12} color="#ffffffcc" />
              <Text style={styles.cityText}>{CONTRACTOR.city}</Text>
            </View>
          </View>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.stat}><Text style={styles.statVal}>{CONTRACTOR.projectsDone}+</Text><Text style={styles.statLbl}>{t("projects")}</Text></View>
          <View style={styles.statDivider} />
          <View style={styles.stat}><Text style={styles.statVal}>★ {CONTRACTOR.rating}</Text><Text style={styles.statLbl}>{CONTRACTOR.reviews} {t("reviews")}</Text></View>
          <View style={styles.statDivider} />
          <View style={styles.stat}><Text style={styles.statVal}>{CONTRACTOR.yearsActive} yrs</Text><Text style={styles.statLbl}>{t("yearsInBusiness")}</Text></View>
        </View>
      </View>

      <View style={styles.body}>
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{t("specialty")}</Text>
          <View style={styles.tagRow}>
            {CONTRACTOR.specialties.map((s) => (
              <View key={s} style={[styles.tag, { backgroundColor: "#EFF6FF" }]}>
                <Text style={[styles.tagText, { color: "#1E3A8A" }]}>{s}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Business Details</Text>
          {[
            { icon: "shield", label: "GST Verified", value: "27AADCB2230M1ZT" },
            { icon: "award", label: "License", value: "MH-CON-2012-004521" },
            { icon: "dollar-sign", label: t("budget"), value: "₹5L – ₹1Cr" },
            { icon: "clock", label: t("yearsInBusiness"), value: `${CONTRACTOR.yearsActive} years` },
          ].map((row) => (
            <View key={row.label} style={[styles.detailRow, { borderTopColor: colors.border }]}>
              <Feather name={row.icon as any} size={16} color={colors.secondary} />
              <View>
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
                <Text style={[styles.menuValue, { color: colors.secondary }]}>{item.value}</Text>
              ) : null}
              <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity style={[styles.switchBtn, { borderColor: colors.border }]} onPress={handleSwitch}>
          <Feather name="repeat" size={16} color={colors.mutedForeground} />
          <Text style={[styles.switchBtnText, { color: colors.mutedForeground }]}>{t("switchRole")}</Text>
        </TouchableOpacity>
      </View>

      <LanguagePicker visible={showLangPicker} onClose={() => setShowLangPicker(false)} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingBottom: 24 },
  headerTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  headerTitle: { fontSize: 17, fontFamily: "Inter_600SemiBold", color: "#fff" },
  avatarRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 },
  avatar: { width: 64, height: 64, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.2)", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "rgba(255,255,255,0.4)" },
  avatarText: { fontSize: 26, fontFamily: "Inter_700Bold", color: "#fff" },
  nameCol: { gap: 3 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  companyName: { fontSize: 18, fontFamily: "Inter_700Bold", color: "#fff" },
  ownerName: { fontSize: 13, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  cityRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  cityText: { fontSize: 12, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  statsRow: { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 14, padding: 14 },
  stat: { flex: 1, alignItems: "center" },
  statVal: { fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff", marginBottom: 2 },
  statLbl: { fontSize: 10, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  statDivider: { width: 1, backgroundColor: "rgba(255,255,255,0.25)" },
  body: { padding: 20, gap: 12 },
  section: { borderRadius: 16, borderWidth: 1, padding: 16 },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 10 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  tagText: { fontSize: 12, fontFamily: "Inter_500Medium" },
  detailRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: 1, gap: 12 },
  detailLabel: { fontSize: 11, fontFamily: "Inter_400Regular" },
  detailValue: { fontSize: 14, fontFamily: "Inter_500Medium" },
  menuItem: { flexDirection: "row", alignItems: "center", paddingVertical: 13, gap: 12 },
  menuLabel: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  menuValue: { fontSize: 13, fontFamily: "Inter_500Medium" },
  switchBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 14, paddingVertical: 14, gap: 8 },
  switchBtnText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
