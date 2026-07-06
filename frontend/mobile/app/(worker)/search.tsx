import React, { useState } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CategoryPill } from "@/components/CategoryPill";
import { JobCard } from "@/components/JobCard";
import { SearchBar } from "@/components/SearchBar";
import { CITIES, JOBS, SKILLS, type Job } from "@/data/mockData";
import { useColors } from "@/hooks/useColors";
import { useTranslation } from "@/hooks/useTranslation";

export default function WorkerSearchScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [selectedSkill, setSelectedSkill] = useState("All");
  const [selectedCity, setSelectedCity] = useState("All Cities");

  const topPadding = Platform.OS === "web" ? 67 : insets.top;
  const bottomPadding = Platform.OS === "web" ? 34 + 84 : insets.bottom + 80;

  const filtered = JOBS.filter((j) => {
    const matchSkill = selectedSkill === "All" || j.skill === selectedSkill;
    const matchCity = selectedCity === "All Cities" || j.city === selectedCity;
    const matchQuery =
      !query ||
      j.title.toLowerCase().includes(query.toLowerCase()) ||
      j.skill.toLowerCase().includes(query.toLowerCase()) ||
      j.city.toLowerCase().includes(query.toLowerCase()) ||
      j.contractorName.toLowerCase().includes(query.toLowerCase());
    return matchSkill && matchCity && matchQuery;
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPadding + 12, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.foreground }]}>Find Jobs</Text>
        <SearchBar
          value={query}
          onChangeText={setQuery}
          placeholder={t("searchJobs")}
        />
      </View>

      <View style={[styles.filterSection, { borderBottomColor: colors.border }]}>
        <Text style={[styles.filterLabel, { color: colors.mutedForeground }]}>Skills</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {SKILLS.map((s) => (
            <CategoryPill key={s} label={s} isSelected={selectedSkill === s} onPress={() => setSelectedSkill(s)} />
          ))}
        </ScrollView>
        <Text style={[styles.filterLabel, { color: colors.mutedForeground }]}>City</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {CITIES.map((c) => (
            <CategoryPill key={c} label={c} isSelected={selectedCity === c} onPress={() => setSelectedCity(c)} />
          ))}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: bottomPadding }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.resultCount, { color: colors.mutedForeground }]}>
          {filtered.length} {filtered.length === 1 ? "job" : "jobs"} found
        </Text>
        {filtered.length === 0 ? (
          <View style={styles.empty}>
            <Text style={[styles.emptyIcon, { color: colors.mutedForeground }]}>
              No jobs found
            </Text>
            <Text style={[styles.emptyDesc, { color: colors.mutedForeground }]}>
              Try adjusting your filters
            </Text>
          </View>
        ) : (
          filtered.map((job) => (
            <JobCard key={job.id} job={job} onApply={() => {}} />
          ))
        )}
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
  title: {
    fontSize: 22,
    fontFamily: "Inter_700Bold",
  },
  filterSection: {
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    gap: 6,
  },
  filterLabel: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
    paddingHorizontal: 20,
    marginBottom: 2,
  },
  filterScroll: {
    paddingHorizontal: 20,
    paddingBottom: 4,
  },
  resultCount: {
    fontSize: 13,
    fontFamily: "Inter_400Regular",
    marginBottom: 12,
  },
  empty: {
    alignItems: "center",
    paddingVertical: 48,
    gap: 8,
  },
  emptyIcon: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
  },
  emptyDesc: {
    fontSize: 14,
    fontFamily: "Inter_400Regular",
  },
});
