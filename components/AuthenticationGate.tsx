import React, { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";

export default function AuthenticationGate({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (!session && pathname !== "/acesso") {
      router.replace("/acesso");
      return;
    }

    if (session && pathname === "/acesso") {
      router.replace(session.user.role === "admin" ? "/administracao" : "/");
      return;
    }

    if (session && pathname === "/administracao" && session.user.role !== "admin") {
      router.replace("/");
    }
  }, [loading, pathname, router, session]);

  if (loading || (!session && pathname !== "/acesso")) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#244C78" />
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    minHeight: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F6FA",
  },
});
