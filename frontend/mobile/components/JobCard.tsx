import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import type { Job } from "@/data/mockData";

interface JobCardProps {
  job: Job;
  onApply?: (job: Job) => void;
  onSave?: (job: Job) => void;
}

const SKILL_COLORS: Record<string, string> = {
  Mason: "#EA580C",
  Electrician: "#2563EB",
  Carpenter: "#92400E",
  Plumber: "#0369A1",
  Painter: "#7C3AED",
  "Steel Fixer": "#064E3B",
  Welder: "#BE185D",
  "Tile Worker": "#B45309",
  "Civil Sup.": "#1E3A8A",
  Foreman: "#166534",
};

export function JobCard({ job, onApply, onSave }: JobCardProps) {
  const colors = useColors();
  const skillColor = SKILL_COLORS[job.skill] || colors.primary;

  const salaryText =
    job.salaryType === "day"
      ? `₹${job.salary.toLocaleString("en-IN")}/day`
      : `₹${job.salary.toLocaleString("en-IN")}/mo`;

  const postedText =
    job.postedDaysAgo === 0
      ? "Today"
      : job.postedDaysAgo === 1
        ? "Yesterday"
        : `${job.postedDaysAgo}d ago`;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: skillColor + "20" }]}>
          <Text style={[styles.avatarText, { color: skillColor }]}>
            {job.contractorName.charAt(0)}
          </Text>
        </View>
        <View style={styles.headerInfo}>
          <Text style={[styles.contractorName, { color: colors.mutedForeground }]} numberOfLines={1}>
            {job.contractorName}
          </Text>
          <Text style={[styles.jobTitle, { color: colors.foreground }]} numberOfLines={2}>
            {job.title}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onSave?.(job);
          }}
          style={styles.saveBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Feather name="bookmark" size={18} color={colors.mutedForeground} />
        </TouchableOpacity>
      </View>

      <View style={styles.badges}>
        <View style={[styles.skillBadge, { backgroundColor: skillColor + "15" }]}>
          <Text style={[styles.skillBadgeText, { color: skillColor }]}>{job.skill}</Text>
        </View>
        {job.isVerified && (
          <View style={[styles.badge, { backgroundColor: "#16A34A15" }]}>
            <Feather name="check-circle" size={10} color="#16A34A" />
            <Text style={[styles.badgeText, { color: "#16A34A" }]}>Verified</Text>
          </View>
        )}
        {job.isUrgent && (
          <View style={[styles.badge, { backgroundColor: "#DC262615" }]}>
            <Feather name="zap" size={10} color="#DC2626" />
            <Text style={[styles.badgeText, { color: "#DC2626" }]}>Urgent</Text>
          </View>
        )}
      </View>

      <View style={styles.details}>
        <View style={styles.detailRow}>
          <Feather name="map-pin" size={13} color={colors.mutedForeground} />
          <Text style={[styles.detailText, { color: colors.mutedForeground }]}>
            {job.location}, {job.city}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Feather name="users" size={13} color={colors.mutedForeground} />
          <Text style={[styles.detailText, { color: colors.mutedForeground }]}>
            {job.workers} {job.workers === 1 ? "worker" : "workers"} needed
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Feather name="clock" size={13} color={colors.mutedForeground} />
          <Text style={[styles.detailText, { color: colors.mutedForeground }]}>
            {job.duration} · {postedText}
          </Text>
        </View>
      </View>

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <View>
          <Text style={[styles.salary, { color: colors.primary }]}>{salaryText}</Text>
        </View>
        <TouchableOpacity
          style={[styles.applyBtn, { backgroundColor: colors.primary }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            onApply?.(job);
          }}
        >
          <Text style={[styles.applyText, { color: colors.primaryForeground }]}>Apply</Text>
        </TouchableOpacity>
      </View>
    </View>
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
    marginBottom: 10,
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: 16,
    fontFamily: "Inter_700Bold",
  },
  headerInfo: {
    flex: 1,
  },
  contractorName: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
    marginBottom: 2,
  },
  jobTitle: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    lineHeight: 20,
  },
  saveBtn: {
    padding: 2,
  },
  badges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 10,
  },
  skillBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  skillBadgeText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    gap: 3,
  },
  badgeText: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
  },
  details: {
    gap: 5,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  detailText: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    paddingTop: 12,
  },
  salary: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  applyBtn: {
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderRadius: 10,
  },
  applyText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
});
