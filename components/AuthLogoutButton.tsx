import React from "react";
import { Text, TouchableOpacity, StyleSheet } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";

export default function AuthLogoutButton() {
  const router = useRouter();
  const { signOut } = useAuth();

  async function sair() {
    await signOut();
    router.replace("/acesso");
  }

  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Sair do Refukids" onPress={sair} style={styles.button}>
      <Text style={styles.label}>Sair</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: "#D5DEE7", backgroundColor: "#FFFFFF", marginRight: 8 },
  label: { color: "#344054", fontSize: 12, fontWeight: "700" },
});
