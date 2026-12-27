import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import { loginWithIdentifier, type AuthRole } from "@/services/auth";

export default function Acesso() {
  const { width } = useWindowDimensions();
  const wide = width >= 820;
  const router = useRouter();
  const { signIn } = useAuth();

  const [role, setRole] = useState<AuthRole>("collaborator");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function entrar() {
    setError("");
    if (!identifier.trim() || !password) {
      setError(role === "admin" ? "Informe o usuário e a senha." : "Informe o CPF e a senha.");
      return;
    }

    setSubmitting(true);
    try {
      const nextSession = await loginWithIdentifier(identifier.trim(), password);

      if (nextSession.user.role !== role) {
        throw new Error(role === "admin"
          ? "Esta conta não possui acesso de administrador."
          : "Esta conta não possui acesso de colaborador.");
      }

      await signIn(nextSession);
      router.replace(role === "admin" ? "/administracao" : "/");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível entrar. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.keyboard}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={[styles.layout, wide && styles.layoutWide]}>
            <View style={[styles.brandPanel, wide && styles.brandPanelWide]}>
              <View style={styles.brandTop}>
                <Image source={require("@/assets/images/refukids.png")} style={styles.logo} resizeMode="contain" />
                <Text style={styles.brandName}>Refukids</Text>
              </View>
              <View style={styles.brandCopy}>
                <Text style={styles.eyebrow}>ÁREA REFÚGIO</Text>
                <Text style={styles.heroTitle}>Cuidado e organização em cada etapa.</Text>
                <Text style={styles.heroText}>
                  Um ambiente seguro para organizar as salas infantis, acompanhar os cadastros e registrar a retirada das crianças.
                </Text>
              </View>
              <View style={styles.brandFooter}>
                <View style={styles.footerDot} />
                <Text style={styles.footerText}>Acesso exclusivo da equipe autorizada</Text>
              </View>
            </View>

            <View style={styles.formPanel}>
              <View style={styles.formHeader}>
                <Text style={styles.kicker}>BEM-VINDO(A)</Text>
                <Text style={styles.title}>Acessar o Refukids</Text>
                <Text style={styles.subtitle}>Escolha seu perfil para continuar.</Text>
              </View>

              <View style={styles.rolePicker}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => { setRole("collaborator"); setError(""); setIdentifier(""); }}
                  style={[styles.roleCard, role === "collaborator" && styles.roleCardActive]}
                >
                  <Text style={[styles.roleIcon, role === "collaborator" && styles.roleIconActive]}>◉</Text>
                  <Text style={[styles.roleTitle, role === "collaborator" && styles.roleTitleActive]}>Colaborador</Text>
                  <Text style={styles.roleDescription}>Cadastro e entrega</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => { setRole("admin"); setError(""); setIdentifier(""); }}
                  style={[styles.roleCard, role === "admin" && styles.roleCardActive]}
                >
                  <Text style={[styles.roleIcon, role === "admin" && styles.roleIconActive]}>⌘</Text>
                  <Text style={[styles.roleTitle, role === "admin" && styles.roleTitleActive]}>Administrador</Text>
                  <Text style={styles.roleDescription}>Painel de gestão</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>{role === "admin" ? "Nome de usuário" : "CPF do colaborador"}</Text>
                <TextInput
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder={role === "admin" ? "Digite seu usuário" : "Digite os 11 números do CPF"}
                  placeholderTextColor="#98A2B3"
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType={role === "admin" ? "default" : "numeric"}
                  style={styles.input}
                  editable={!submitting}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Senha</Text>
                <View style={styles.passwordWrap}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Digite sua senha"
                    placeholderTextColor="#98A2B3"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    style={styles.passwordInput}
                    editable={!submitting}
                    onSubmitEditing={entrar}
                    returnKeyType="go"
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.showButton}>
                    <Text style={styles.showText}>{showPassword ? "Ocultar" : "Mostrar"}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

              <TouchableOpacity
                activeOpacity={0.88}
                onPress={entrar}
                disabled={submitting}
                style={[styles.submitButton, submitting && styles.submitDisabled]}
              >
                {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Entrar no sistema</Text>}
              </TouchableOpacity>

              <Text style={styles.helpText}>
                {role === "admin"
                  ? "O acesso administrativo é criado e autorizado pela administração da igreja."
                  : "O acesso de colaboradores depende de cadastro e aprovação da administração."}
              </Text>

              <View style={styles.legal}>
                <Text style={styles.legalText}>Refukids · Área Refúgio</Text>
                <Text style={styles.legalText}>Acesso protegido por autenticação</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, minHeight: "100%", backgroundColor: "#F3F6FA" },
  keyboard: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: "center", padding: 18 },
  layout: { width: "100%", maxWidth: 1060, alignSelf: "center", backgroundColor: "#FFFFFF", borderRadius: 26, overflow: "hidden", elevation: 5, shadowColor: "#18324F", shadowOpacity: 0.10, shadowRadius: 26, shadowOffset: { width: 0, height: 12 } },
  layoutWide: { flexDirection: "row", minHeight: 650 },
  brandPanel: { backgroundColor: "#173653", padding: 28, minHeight: 260, justifyContent: "space-between" },
  brandPanelWide: { width: "43%", padding: 42, minHeight: 650 },
  brandTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  logo: { width: 54, height: 54 },
  brandName: { color: "#FFFFFF", fontSize: 25, fontWeight: "800", letterSpacing: 0.3 },
  brandCopy: { marginTop: 36, marginBottom: 28 },
  eyebrow: { color: "#9FC6E5", fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  heroTitle: { color: "#FFFFFF", fontSize: 31, lineHeight: 39, fontWeight: "800", marginTop: 14, maxWidth: 360 },
  heroText: { color: "#D5E2EE", fontSize: 15, lineHeight: 24, marginTop: 16, maxWidth: 370 },
  brandFooter: { flexDirection: "row", alignItems: "center", gap: 9 },
  footerDot: { width: 8, height: 8, borderRadius: 10, backgroundColor: "#75C7A8" },
  footerText: { color: "#D5E2EE", fontSize: 12 },
  formPanel: { paddingHorizontal: 28, paddingVertical: 32, flex: 1, justifyContent: "center" },
  formHeader: { marginBottom: 25 },
  kicker: { color: "#557A9A", fontSize: 11, fontWeight: "800", letterSpacing: 1.8 },
  title: { color: "#1B2B3B", fontSize: 27, fontWeight: "800", marginTop: 8 },
  subtitle: { color: "#697586", fontSize: 14, marginTop: 7 },
  rolePicker: { flexDirection: "row", gap: 12, marginBottom: 24 },
  roleCard: { flex: 1, minHeight: 102, borderWidth: 1, borderColor: "#E1E7EE", borderRadius: 14, padding: 13, backgroundColor: "#FFFFFF" },
  roleCardActive: { borderColor: "#2F6796", backgroundColor: "#F0F6FB" },
  roleIcon: { color: "#8C9AA8", fontSize: 19, fontWeight: "700" },
  roleIconActive: { color: "#2F6796" },
  roleTitle: { color: "#344054", fontSize: 14, fontWeight: "700", marginTop: 6 },
  roleTitleActive: { color: "#1D4F78" },
  roleDescription: { color: "#7B8794", fontSize: 11, marginTop: 4 },
  fieldGroup: { marginBottom: 17 },
  label: { color: "#344054", fontSize: 13, fontWeight: "700", marginBottom: 8 },
  input: { height: 50, borderWidth: 1, borderColor: "#D8E0E8", borderRadius: 10, backgroundColor: "#FFFFFF", paddingHorizontal: 14, color: "#1D2939", fontSize: 15, outlineStyle: "none" as any },
  passwordWrap: { height: 50, flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: "#D8E0E8", borderRadius: 10, paddingLeft: 14, paddingRight: 10 },
  passwordInput: { flex: 1, height: 48, color: "#1D2939", fontSize: 15, outlineStyle: "none" as any },
  showButton: { paddingHorizontal: 6, paddingVertical: 8 },
  showText: { color: "#2F6796", fontSize: 12, fontWeight: "700" },
  error: { color: "#B42318", backgroundColor: "#FEF3F2", borderRadius: 8, padding: 10, fontSize: 12, lineHeight: 17, marginBottom: 14 },
  submitButton: { height: 52, borderRadius: 10, backgroundColor: "#245A85", alignItems: "center", justifyContent: "center", marginTop: 5 },
  submitDisabled: { opacity: 0.65 },
  submitText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  helpText: { color: "#7A8795", fontSize: 12, lineHeight: 18, marginTop: 17, textAlign: "center" },
  legal: { borderTopWidth: 1, borderTopColor: "#EEF1F4", marginTop: 27, paddingTop: 15, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  legalText: { color: "#98A2B3", fontSize: 10 },
});
