import { Feather } from "@expo/vector-icons";
import { useCreateRating } from "@workspace/api-client-react";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useToast } from "@/context/ToastContext";
import { useColors } from "@/hooks/useColors";

export default function RateScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { showToast } = useToast();
  const params = useLocalSearchParams<{ toUserId: string; jobId: string; name?: string }>();

  const createRating = useCreateRating();
  const [score, setScore] = useState(0);
  const [review, setReview] = useState("");

  const topPadding = Platform.OS === "web" ? 24 : insets.top + 12;

  const submit = async () => {
    if (score < 1) {
      showToast("Tap a star to rate", "error");
      return;
    }
    try {
      await createRating.mutateAsync({
        data: { toUserId: params.toUserId, jobId: params.jobId, score, review: review.trim() || undefined },
      });
      showToast("Thanks for your rating ★", "success");
      router.back();
    } catch (err: any) {
      showToast(err?.data?.message ?? "Couldn't submit rating", "error");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: topPadding }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={10}>
          <Feather name="arrow-left" size={22} color={colors.foreground} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.foreground }]}>Rate</Text>
      </View>

      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        How was your experience with {params.name || "them"}?
      </Text>

      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <TouchableOpacity key={n} onPress={() => setScore(n)} hitSlop={6}>
            <Feather name="star" size={40} color={n <= score ? "#F59E0B" : colors.border} style={{ marginHorizontal: 4 }} />
          </TouchableOpacity>
        ))}
      </View>

      <TextInput
        style={[styles.review, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
        value={review}
        onChangeText={setReview}
        placeholder="Add a short review (optional)"
        placeholderTextColor={colors.mutedForeground}
        multiline
        numberOfLines={4}
        textAlignVertical="top"
      />

      <TouchableOpacity style={[styles.submit, { backgroundColor: colors.primary }]} onPress={submit} disabled={createRating.isPending}>
        {createRating.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Submit rating</Text>}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20 },
  header: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 20 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold" },
  subtitle: { fontSize: 15, fontFamily: "Inter_400Regular", marginBottom: 24 },
  stars: { flexDirection: "row", justifyContent: "center", marginBottom: 28 },
  review: { borderRadius: 12, borderWidth: 1.5, padding: 14, fontSize: 15, fontFamily: "Inter_400Regular", minHeight: 100, marginBottom: 20 },
  submit: { height: 54, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  submitText: { color: "#fff", fontSize: 17, fontFamily: "Inter_700Bold" },
});
