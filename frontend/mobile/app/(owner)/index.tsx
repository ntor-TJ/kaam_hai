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
import { ContractorCard } from "@/components/ContractorCard";
import { CostEstimator } from "@/components/CostEstimator";
import {
  NotificationSheet,
  OWNER_NOTIFICATIONS,
} from "@/components/NotificationSheet";
import { SectionHeader } from "@/components/SectionHeader";
import { StatCard } from "@/components/StatCard";
import { CONTRACTORS } from "@/data/mockData";
import { useColors } from "@/hooks/useColors";
import { useTranslation } from "@/hooks/useTranslation";
import { notify } from "@/services/notifications";

export default function OwnerHomeScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [showNotifs, setShowNotifs] = useState(false);
  const [showEstimator, setShowEstimator] = useState(false);

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;
  const unreadCount = OWNER_NOTIFICATIONS.filter((n) => !n.isRead).length;

  const QUICK_ACTIONS = [
    {
      icon: "search",
      label: t("findContractors"),
      color: "#16A34A",
      bg: "#F0FDF4",
      onPress: () => router.navigate("/(owner)/search"),
    },
    {
      icon: "file-text",
      label: t("getQuote"),
      color: "#F97316",
      bg: "#FFF7ED",
      onPress: () => router.navigate("/(owner)/quotations"),
    },
    {
      icon: "map",
      label: "View Map",
      color: "#2563EB",
      bg: "#EFF6FF",
      onPress: () => Alert.alert("Map View", "Interactive map with contractor locations coming soon!"),
    },
    {
      icon: "trending-up",
      label: "Budget Plan",
      color: "#7C3AED",
      bg: "#F5F3FF",
      onPress: () => router.navigate("/owner-new-project"),
    },
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={["#16A34A", "#15803D"]}
        style={[styles.header, { paddingTop: topPadding + 12 }]}
      >
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.greeting}>Good morning 👋</Text>
            <Text style={styles.userName}>Priya Sharma</Text>
          </View>
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowNotifs(true);
            }}
          >
            <Feather name="bell" size={20} color="#fff" />
            {unreadCount > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
        <Text style={styles.tagline}>Find trusted contractors for your project</Text>

        <TouchableOpacity
          style={styles.aiCard}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.navigate("/owner-new-project");
          }}
        >
          <View style={styles.aiCardLeft}>
            <View style={[styles.aiIconBox, { backgroundColor: "#F0FDF4" }]}>
              <Feather name="cpu" size={20} color="#16A34A" />
            </View>
            <View>
              <Text style={styles.aiCardTitle}>AI Cost Estimator</Text>
              <Text style={styles.aiCardDesc}>Get instant construction cost estimate →</Text>
            </View>
          </View>
          <View style={[styles.aiBadge, { backgroundColor: "#16A34A15" }]}>
            <Text style={styles.aiBadgeText}>Free</Text>
          </View>
        </TouchableOpacity>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={{ paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.statsSection}>
          <View style={styles.statsRow}>
            <StatCard icon="file-text" value="2" label="Active Quotes" color="#16A34A" />
            <StatCard icon="check-circle" value="1" label={t("projects")} color="#F97316" />
            <StatCard icon="star" value="4.8" label={t("rating")} color="#F59E0B" />
          </View>
        </View>

        <View style={styles.quickActions}>
          <SectionHeader title="Quick Actions" />
          <View style={styles.actionRow}>
            {QUICK_ACTIONS.map((action) => (
              <TouchableOpacity
                key={action.label}
                style={[styles.actionBtn, { backgroundColor: action.bg, borderColor: colors.border }]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  action.onPress();
                }}
              >
                <Feather name={action.icon as any} size={22} color={action.color} />
                <Text style={[styles.actionLabel, { color: colors.foreground }]}>{action.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader
            title="Top Contractors Near You"
            onSeeAll={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.navigate("/(owner)/search");
            }}
            seeAllLabel={t("seeAll")}
          />
          {CONTRACTORS.slice(0, 3).map((c) => (
            <ContractorCard
              key={c.id}
              contractor={c}
              onGetQuote={() => {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                notify.quoteSent(c.company);
              }}
              onViewProfile={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                Alert.alert(c.company, `Owner: ${c.name}\nSpecialties: ${c.specialties.join(", ")}\nRating: ★${c.rating}\nProjects: ${c.projectsDone}+\n\nTap "Get Quote" to request a quotation.`);
              }}
            />
          ))}
        </View>
      </ScrollView>

      <NotificationSheet
        visible={showNotifs}
        onClose={() => setShowNotifs(false)}
        notifications={OWNER_NOTIFICATIONS}
        role="owner"
      />

      <CostEstimator
        visible={showEstimator}
        onClose={() => setShowEstimator(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingBottom: 20 },
  headerTop: {
    flexDirection: "row", justifyContent: "space-between",
    alignItems: "center", marginBottom: 4,
  },
  greeting: { fontSize: 13, color: "#ffffffcc", fontFamily: "Inter_400Regular" },
  userName: { fontSize: 20, color: "#fff", fontFamily: "Inter_700Bold" },
  notifBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center", justifyContent: "center",
  },
  notifBadge: {
    position: "absolute", top: 6, right: 6,
    minWidth: 16, height: 16, borderRadius: 8,
    backgroundColor: "#DC2626", alignItems: "center", justifyContent: "center",
    borderWidth: 1.5, borderColor: "#16A34A",
  },
  notifBadgeText: { fontSize: 9, color: "#fff", fontFamily: "Inter_700Bold" },
  tagline: { fontSize: 13, color: "#ffffffcc", fontFamily: "Inter_400Regular", marginBottom: 14 },
  aiCard: {
    backgroundColor: "#fff", borderRadius: 16, padding: 14,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    shadowColor: "#000", shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 8, elevation: 4,
  },
  aiCardLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  aiIconBox: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  aiCardTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: "#0F172A" },
  aiCardDesc: { fontSize: 12, fontFamily: "Inter_400Regular", color: "#16A34A", marginTop: 1 },
  aiBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  aiBadgeText: { fontSize: 11, fontFamily: "Inter_700Bold", color: "#16A34A" },
  statsSection: { padding: 20 },
  statsRow: { flexDirection: "row", gap: 10 },
  quickActions: { paddingHorizontal: 20, marginBottom: 20 },
  actionRow: { flexDirection: "row", gap: 10 },
  actionBtn: {
    flex: 1, borderRadius: 14, borderWidth: 1,
    paddingVertical: 14, alignItems: "center", gap: 6,
  },
  actionLabel: { fontSize: 10, fontFamily: "Inter_500Medium", textAlign: "center" },
  section: { paddingHorizontal: 20, marginBottom: 20 },
});
