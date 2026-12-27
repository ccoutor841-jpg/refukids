import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";

const modules = [
  { title: "Crianças cadastradas", description: "Consultar registros e situação de retirada.", icon: "01" },
  { title: "Colaboradores", description: "Aprovar, bloquear e acompanhar acessos.", icon: "02" },
  { title: "Salas", description: "Organizar as salas e suas equipes.", icon: "03" },
  { title: "Histórico de entregas", description: "Consultar quem cadastrou e quem realizou cada entrega.", icon: "04" },
];

export default function Administracao() {
  const router = useRouter();
  const { session, signOut } = useAuth();

  async function sair() {
    await signOut();
    router.replace("/acesso");
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>ÁREA REFÚGIO · REFUKIDS</Text>
          <Text style={styles.title}>Painel administrativo</Text>
          <Text style={styles.greeting}>Olá, {session?.user.full_name || "Administrador"}.</Text>
        </View>
        <TouchableOpacity onPress={sair} style={styles.logout}><Text style={styles.logoutText}>Sair</Text></TouchableOpacity>
      </View>

      <View style={styles.notice}>
        <Text style={styles.noticeTitle}>Estrutura inicial do painel</Text>
        <Text style={styles.noticeText}>
          O acesso administrativo está separado do acesso de colaboradores. Os módulos abaixo serão conectados ao banco centralizado e às permissões antes de receber dados reais.
        </Text>
      </View>

      <View style={styles.grid}>
        {modules.map((item) => (
          <View key={item.title} style={styles.card}>
            <Text style={styles.cardNumber}>{item.icon}</Text>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardDescription}>{item.description}</Text>
            <Text style={styles.pending}>Integração em preparação</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F3F6FA" },
  content: { width: "100%", maxWidth: 1120, alignSelf: "center", padding: 22 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 14, marginTop: 22, marginBottom: 25 },
  kicker: { color: "#537895", fontSize: 11, fontWeight: "800", letterSpacing: 1.7 },
  title: { color: "#1B2B3B", fontSize: 29, fontWeight: "800", marginTop: 8 },
  greeting: { color: "#667085", fontSize: 14, marginTop: 7 },
  logout: { borderWidth: 1, borderColor: "#D5DEE7", borderRadius: 10, paddingVertical: 10, paddingHorizontal: 18, backgroundColor: "#FFFFFF" },
  logoutText: { color: "#344054", fontSize: 13, fontWeight: "700" },
  notice: { padding: 18, backgroundColor: "#EAF2F8", borderRadius: 14, marginBottom: 20 },
  noticeTitle: { color: "#1E4C70", fontSize: 15, fontWeight: "800" },
  noticeText: { color: "#4B647A", fontSize: 13, lineHeight: 20, marginTop: 6 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  card: { backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E6EBF0", borderRadius: 14, padding: 18, width: "48%", minWidth: 260, flexGrow: 1, minHeight: 170 },
  cardNumber: { color: "#6B8EAA", fontSize: 12, fontWeight: "800" },
  cardTitle: { color: "#24384A", fontSize: 16, fontWeight: "800", marginTop: 14 },
  cardDescription: { color: "#667085", fontSize: 12, lineHeight: 18, marginTop: 7 },
  pending: { color: "#8B6E35", fontSize: 11, fontWeight: "700", marginTop: 14 },
});
