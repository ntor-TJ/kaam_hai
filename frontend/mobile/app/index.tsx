import { useRouter } from "expo-router";
import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useApp } from "@/context/AppContext";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function IndexScreen() {
  const router = useRouter();
  const { role, isLoading } = useApp();
  const { status, user } = useAuth();
  const colors = useColors();

  useEffect(() => {
    if (isLoading || status === "loading") return;

    // Not signed in → onboarding (language → role → phone → OTP).
    if (status === "unauthenticated") {
      router.replace("/onboarding");
      return;
    }

    // Signed in → route by role (prefer the verified role from the session).
    const activeRole = user?.role ?? role;
    if (activeRole === "worker") router.replace("/(worker)");
    else if (activeRole === "contractor") router.replace("/(contractor)");
    else if (activeRole === "owner") router.replace("/(owner)");
    else router.replace("/onboarding");
  }, [status, user, role, isLoading]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
