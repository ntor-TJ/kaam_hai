import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import type { Contractor } from "@/data/mockData";

interface ContractorCardProps {
  contractor: Contractor;
  onGetQuote?: (c: Contractor) => void;
  onViewProfile?: (c: Contractor) => void;
}

const AVATAR_COLORS = [
  "#F97316", "#2563EB", "#16A34A", "#7C3AED", "#DC2626",
  "#0369A1", "#92400E", "#BE185D", "#064E3B",
];

function formatBudget(n: number): string {
  if (n >= 10000000) return `₹${(n / 10000000).toFixed(0)}Cr`;
  if (n >= 100000) return `₹${(n / 100000).toFixed(0)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(0)}K`;
  return `₹${n}`;
}

export function ContractorCard({ contractor, onGetQuote, onViewProfile }: ContractorCardProps) {
  const colors = useColors();
  const avatarColor = AVATAR_COLORS[contractor.name.charCodeAt(0) % AVATAR_COLORS.length];

  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onViewProfile?.(contractor);
      }}
      activeOpacity={0.9}
    >
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
          <Text style={styles.avatarText}>{contractor.company.charAt(0)}</Text>
        </View>
        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text style={[styles.companyName, { color: colors.foreground }]} numberOfLines={1}>
              {contractor.company}
            </Text>
            {contractor.isVerified && (
              <Feather name="check-circle" size={14} color="#16A34A" />
            )}
          </View>
          <Text style={[styles.ownerName, { color: colors.mutedForeground }]}>
            {contractor.name}
          </Text>
          <View style={styles.locationRow}>
            <Feather name="map-pin" size={11} color={colors.mutedForeground} />
            <Text style={[styles.city, { color: colors.mutedForeground }]}>{contractor.city}</Text>
            <Text style={[styles.dot, { color: colors.mutedForeground }]}>·</Text>
            <Text style={[styles.city, { color: colors.mutedForeground }]}>
              {contractor.yearsActive} yrs active
            </Text>
          </View>
        </View>
        <View style={styles.ratingBox}>
          <Text style={[styles.ratingValue, { color: colors.foreground }]}>
            ★ {contractor.rating}
          </Text>
          <Text style={[styles.reviewCount, { color: colors.mutedForeground }]}>
            {contractor.reviews}
          </Text>
        </View>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.secondary }]}>
            {contractor.projectsDone}+
          </Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Projects</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.secondary }]}>
            {formatBudget(contractor.minBudget)}
          </Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Min Budget</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.secondary }]}>
            {formatBudget(contractor.maxBudget)}
          </Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Max Budget</Text>
        </View>
      </View>

      <View style={styles.specialties}>
        {contractor.specialties.slice(0, 3).map((s) => (
          <View key={s} style={[styles.specTag, { backgroundColor: colors.accent }]}>
            <Text style={[styles.specText, { color: colors.accentForeground }]}>{s}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={[styles.quoteBtn, { backgroundColor: colors.primary }]}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
          onGetQuote?.(contractor);
        }}
      >
        <Feather name="file-text" size={15} color="#fff" />
        <Text style={styles.quoteBtnText}>Get Quotation</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 12,
    gap: 10,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
    color: "#fff",
  },
  info: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  companyName: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  ownerName: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  city: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
  dot: {
    fontSize: 11,
  },
  ratingBox: {
    alignItems: "center",
  },
  ratingValue: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
  },
  reviewCount: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
  },
  stats: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  stat: {
    flex: 1,
    alignItems: "center",
  },
  statValue: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    fontFamily: "Inter_400Regular",
  },
  divider: {
    width: 1,
    height: 28,
  },
  specialties: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  specTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  specText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  quoteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    height: 44,
    borderRadius: 12,
    gap: 6,
  },
  quoteBtnText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    color: "#fff",
  },
});
