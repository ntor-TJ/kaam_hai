import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useColors } from "@/hooks/useColors";
import type { Worker } from "@/data/mockData";

interface WorkerCardProps {
  worker: Worker;
  onHire?: (worker: Worker) => void;
  onCall?: (worker: Worker) => void;
}

const AVATAR_COLORS = [
  "#F97316", "#2563EB", "#16A34A", "#7C3AED", "#DC2626",
  "#0369A1", "#92400E", "#BE185D", "#064E3B",
];

export function WorkerCard({ worker, onHire, onCall }: WorkerCardProps) {
  const colors = useColors();
  const avatarColor = AVATAR_COLORS[worker.name.charCodeAt(0) % AVATAR_COLORS.length];

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.header}>
        <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
          <Text style={styles.avatarText}>{worker.name.charAt(0)}</Text>
        </View>
        <View style={styles.info}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: colors.foreground }]}>{worker.name}</Text>
            {worker.isVerified && (
              <Feather name="check-circle" size={14} color="#16A34A" />
            )}
          </View>
          <Text style={[styles.skill, { color: colors.primary }]}>{worker.skill}</Text>
          <View style={styles.locationRow}>
            <Feather name="map-pin" size={11} color={colors.mutedForeground} />
            <Text style={[styles.location, { color: colors.mutedForeground }]}>
              {worker.city}
            </Text>
          </View>
        </View>
        <View style={[styles.availBadge, {
          backgroundColor: worker.isAvailable ? "#16A34A15" : "#64748B15",
        }]}>
          <View style={[styles.availDot, {
            backgroundColor: worker.isAvailable ? "#16A34A" : "#64748B",
          }]} />
          <Text style={[styles.availText, {
            color: worker.isAvailable ? "#16A34A" : "#64748B",
          }]}>
            {worker.isAvailable ? "Free" : "Busy"}
          </Text>
        </View>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.foreground }]}>{worker.experience}</Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Yrs Exp</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.foreground }]}>★ {worker.rating}</Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{worker.reviews} reviews</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.stat}>
          <Text style={[styles.statValue, { color: colors.foreground }]}>₹{worker.dailyRate}</Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>per day</Text>
        </View>
      </View>

      <View style={styles.skills}>
        {worker.skills.slice(0, 3).map((skill) => (
          <View key={skill} style={[styles.skillTag, { backgroundColor: colors.muted }]}>
            <Text style={[styles.skillTagText, { color: colors.mutedForeground }]}>{skill}</Text>
          </View>
        ))}
      </View>

      <View style={[styles.footer, { borderTopColor: colors.border }]}>
        <TouchableOpacity
          style={[styles.callBtn, { borderColor: colors.border }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onCall?.(worker);
          }}
        >
          <Feather name="phone" size={16} color={colors.foreground} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.hireBtn, { backgroundColor: colors.secondary }]}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            onHire?.(worker);
          }}
        >
          <Text style={[styles.hireText, { color: colors.secondaryForeground }]}>Hire Worker</Text>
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
    marginBottom: 12,
    gap: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
  name: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  skill: {
    fontSize: 13,
    fontFamily: "Inter_500Medium",
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  location: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
  },
  availBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 4,
  },
  availDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  availText: {
    fontSize: 11,
    fontFamily: "Inter_600SemiBold",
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
  skills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 12,
  },
  skillTag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  skillTagText: {
    fontSize: 11,
    fontFamily: "Inter_500Medium",
  },
  footer: {
    flexDirection: "row",
    gap: 10,
    borderTopWidth: 1,
    paddingTop: 12,
  },
  callBtn: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  hireBtn: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  hireText: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
  },
});
