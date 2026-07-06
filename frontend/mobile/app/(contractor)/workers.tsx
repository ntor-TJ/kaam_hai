import React, { useState } from "react";
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CategoryPill } from "@/components/CategoryPill";
import { SearchBar } from "@/components/SearchBar";
import { WorkerCard } from "@/components/WorkerCard";
import { SKILLS, WORKERS, type Worker } from "@/data/mockData";
import { useColors } from "@/hooks/useColors";
import { useTranslation } from "@/hooks/useTranslation";

export default function ContractorWorkersScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [selectedSkill, setSelectedSkill] = useState("All");

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;

  const filtered = WORKERS.filter((w) => {
    const matchSkill = selectedSkill === "All" || w.skill === selectedSkill;
    const matchQuery =
      !query ||
      w.name.toLowerCase().includes(query.toLowerCase()) ||
      w.skill.toLowerCase().includes(query.toLowerCase()) ||
      w.city.toLowerCase().includes(query.toLowerCase());
    return matchSkill && matchQuery;
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Find Workers</Text>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={t("searchWorkersPlaceholder")}
        />
      </View>
      <View style={[styles.filterBar, { borderBottomColor: colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {SKILLS.map((s) => (
            <CategoryPill key={s} label={s} isSelected={selectedSkill === s} onPress={() => setSelectedSkill(s)} />
          ))}
        </ScrollView>
      </View>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.count, { color: colors.mutedForeground }]}>
          {filtered.length} workers found
        </Text>
        {filtered.map((w) => (
          <WorkerCard
            key={w.id}
            worker={w}
            onHire={(worker) => Alert.alert("Hired!", `${worker.name} has been contacted.`)}
            onCall={(worker) => Alert.alert("Calling", `Calling ${worker.name}...`)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    gap: 12,
  },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  filterBar: {
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  filterScroll: { paddingHorizontal: 20 },
  count: { fontSize: 13, fontFamily: "Inter_400Regular", marginBottom: 12 },
});
