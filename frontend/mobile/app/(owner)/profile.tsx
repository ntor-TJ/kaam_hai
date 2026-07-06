import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { deleteMyAccount, exportMyData } from "@workspace/api-client-react";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useColors } from "@/hooks/useColors";
import { useTranslation } from "@/hooks/useTranslation";

const LANG_LABELS: Record<string, string> = {
  en: "English", hi: "हिंदी", ml: "മലയാളം",
  ta: "தமிழ்", te: "తెలుగు", kn: "ಕನ್ನಡ", mr: "मराठी",
};

export default function OwnerProfileScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { setRole, language } = useApp();
  const { logout } = useAuth();
  const { showToast } = useToast();
  const [showLangPicker, setShowLangPicker] = useState(false);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;

  const handleSwitch = () => {
    Alert.alert("Switch Role", "Go back to role selection?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Switch",
        style: "destructive",
        onPress: async () => { await logout(); await setRole(null); router.replace("/onboarding"); },
      },
    ]);
  };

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

  const menuItems = [
    { icon: "globe", label: "Language", value: LANG_LABELS[language], onPress: () => setShowLangPicker(true) },
    { icon: "settings", label: "Account Settings", value: "", onPress: () => Alert.alert("Settings", "Account settings coming soon!") },
    { icon: "shield", label: "Privacy & Security", value: "", onPress: () => Alert.alert("Privacy", "Privacy settings coming soon!") },
    { icon: "heart", label: "Favourite Contractors", value: "", onPress: () => Alert.alert("Favourites", "Saved contractors coming soon!") },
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
      <LinearGradient
        colors={["#16A34A", "#15803D"]}
        style={[styles.header, { paddingTop: topPadding + 12 }]}
      >
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>{t("myProfile")}</Text>
          <TouchableOpacity onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
            <Feather name="edit-2" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
        <View style={styles.avatarRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>P</Text>
          </View>
          <View style={styles.nameCol}>
            <Text style={styles.name}>Priya Sharma</Text>
            <Text style={styles.role}>Building Owner</Text>
            <View style={styles.locationRow}>
              <Feather name="map-pin" size={12} color="#ffffffcc" />
              <Text style={styles.location}>Bandra, Mumbai</Text>
            </View>
          </View>
        </View>
        <View style={styles.statsRow}>
          <View style={styles.stat}><Text style={styles.statVal}>2</Text><Text style={styles.statLbl}>{t("projects")}</Text></View>
          <View style={styles.statDivider} />
          <View style={styles.stat}><Text style={styles.statVal}>5</Text><Text style={styles.statLbl}>Contractors</Text></View>
          <View style={styles.statDivider} />
          <View style={styles.stat}><Text style={styles.statVal}>₹45L</Text><Text style={styles.statLbl}>Invested</Text></View>
        </View>
      </LinearGradient>

      <View style={styles.body}>
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>My {t("projects")}</Text>
          {[
            { name: "3BHK Apartment", city: "Bandra, Mumbai", status: "In Progress", progress: 65 },
            { name: "Office Renovation", city: "Andheri, Mumbai", status: "Completed", progress: 100 },
          ].map((p) => (
            <TouchableOpacity
              key={p.name}
              style={[styles.projectRow, { borderTopColor: colors.border }]}
              onPress={() => Alert.alert(p.name, `Location: ${p.city}\nStatus: ${p.status}\nCompletion: ${p.progress}%`)}
            >
              <View style={styles.projectInfo}>
                <Text style={[styles.projectName, { color: colors.foreground }]}>{p.name}</Text>
                <Text style={[styles.projectCity, { color: colors.mutedForeground }]}>{p.city}</Text>
              </View>
              <View style={[styles.progressBadge, { backgroundColor: p.progress === 100 ? "#F0FDF4" : "#FFF7ED" }]}>
                <Text style={[styles.progressText, { color: p.progress === 100 ? "#16A34A" : "#F97316" }]}>
                  {p.progress === 100 ? "Done ✓" : `${p.progress}%`}
                </Text>
              </View>
            </TouchableOpacity>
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
                <Text style={[styles.menuValue, { color: "#16A34A" }]}>{item.value}</Text>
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
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: "rgba(255,255,255,0.25)", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "rgba(255,255,255,0.5)" },
  avatarText: { fontSize: 26, fontFamily: "Inter_700Bold", color: "#fff" },
  nameCol: { gap: 3 },
  name: { fontSize: 20, fontFamily: "Inter_700Bold", color: "#fff" },
  role: { fontSize: 13, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  location: { fontSize: 12, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  statsRow: { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.15)", borderRadius: 14, padding: 14 },
  stat: { flex: 1, alignItems: "center" },
  statVal: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff", marginBottom: 2 },
  statLbl: { fontSize: 10, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  statDivider: { width: 1, backgroundColor: "rgba(255,255,255,0.3)" },
  body: { padding: 20, gap: 12 },
  section: { borderRadius: 16, borderWidth: 1, padding: 16 },
  sectionTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", marginBottom: 4 },
  projectRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10, borderTopWidth: 1, gap: 10 },
  projectInfo: { flex: 1, gap: 2 },
  projectName: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  projectCity: { fontSize: 12, fontFamily: "Inter_400Regular" },
  progressBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  progressText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
  menuItem: { flexDirection: "row", alignItems: "center", paddingVertical: 13, gap: 12 },
  menuLabel: { flex: 1, fontSize: 14, fontFamily: "Inter_400Regular" },
  menuValue: { fontSize: 13, fontFamily: "Inter_500Medium" },
  switchBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", borderWidth: 1, borderRadius: 14, paddingVertical: 14, gap: 8 },
  switchBtnText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});
