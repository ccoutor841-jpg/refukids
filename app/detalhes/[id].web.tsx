import React, { useEffect, useState } from "react";
import {
  ActivityIndicator, Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import AuthLogoutButton from "@/components/AuthLogoutButton";
import { useAuth } from "@/contexts/AuthContext";
import { deliverChild, getChild, type ChildRecord } from "@/services/refukidsApi";

export default function DetalhesCriancaWeb() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { session } = useAuth();
  const [child, setChild] = useState<ChildRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  async function load() {
    if (!session || !id) return;
    setError("");
    try {
      const data = await getChild(session, String(id));
      setChild(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar o registro.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [session, id]);

  async function chooseDeliveryPhoto() {
    if (!child || !session) return;
    setSaving(true);
    setError("");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.85,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const response = await fetch(asset.uri);
      const file = await response.blob();
      await deliverChild(session, child, { file, mimeType: asset.mimeType || file.type || "image/jpeg" });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível registrar a entrega.");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelivery() {
    if (!child || !session) return;
    setSaving(true);
    setError("");
    try {
      await deliverChild(session, child);
      setConfirming(false);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível registrar a entrega.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>REFUKIDS · REGISTRO Nº {child?.child_number ?? "—"}</Text>
          <Text style={styles.title}>Detalhes da criança</Text>
        </View>
        <AuthLogoutButton />
      </View>

      {loading ? <View style={styles.loading}><ActivityIndicator size="large" color="#245A85" /></View> : child ? (
        <View style={styles.panel}>
          {child.photo_url ? <Image source={{ uri: child.photo_url }} style={styles.photo} /> : null}
          <Text style={styles.name}>{child.name}</Text>
          <View style={styles.info}><Text style={styles.infoLabel}>Responsável legal</Text><Text style={styles.infoValue}>{child.guardian_name}</Text></View>
          <View style={styles.info}><Text style={styles.infoLabel}>Telefone</Text><Text style={styles.infoValue}>{child.guardian_phone}</Text></View>
          <View style={styles.info}><Text style={styles.infoLabel}>Situação</Text><Text style={[styles.infoValue, child.status === "delivered" && styles.delivered]}>{child.status === "delivered" ? "Entregue" : "Aguardando retirada"}</Text></View>
          <View style={styles.info}><Text style={styles.infoLabel}>Cadastrado em</Text><Text style={styles.infoValue}>{new Date(child.created_at).toLocaleString("pt-BR")}</Text></View>
          {child.status === "delivered" ? (
            <>
              <View style={styles.info}><Text style={styles.infoLabel}>Entrega registrada em</Text><Text style={styles.infoValue}>{child.delivered_at ? new Date(child.delivered_at).toLocaleString("pt-BR") : "—"}</Text></View>
              {child.delivery_photo_url ? <Image source={{ uri: child.delivery_photo_url }} style={styles.photo} /> : null}
            </>
          ) : (
            <>
              {confirming ? (
                <View style={styles.confirmBox}>
                  <Text style={styles.confirmTitle}>Confirmar a entrega?</Text>
                  <Text style={styles.confirmText}>O sistema registrará seu usuário e o horário da retirada no histórico.</Text>
                  <View style={styles.confirmActions}>
                    <TouchableOpacity onPress={() => setConfirming(false)} style={styles.cancelButton}><Text style={styles.cancelText}>Cancelar</Text></TouchableOpacity>
                    <TouchableOpacity disabled={saving} onPress={confirmDelivery} style={styles.deliverButton}>
                      {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.deliverText}>Confirmar entrega</Text>}
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <View style={styles.actions}>
                  <TouchableOpacity onPress={() => setConfirming(true)} style={styles.deliverButton}>
                    <Text style={styles.deliverText}>Registrar entrega</Text>
                  </TouchableOpacity>
                  <TouchableOpacity disabled={saving} onPress={chooseDeliveryPhoto} style={styles.photoButton}>
                    {saving ? <ActivityIndicator color="#245A85" /> : <Text style={styles.photoButtonText}>Registrar entrega com fotografia</Text>}
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
          <TouchableOpacity onPress={() => router.replace("/")} style={styles.backButton}>
            <Text style={styles.backText}>Voltar para a listagem</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </ScrollView>
  );
}

const styles=StyleSheet.create({
  page:{flex:1,backgroundColor:"#F3F6FA"},
  content:{width:"100%",maxWidth:820,alignSelf:"center",padding:22,minHeight:"100%"},
  header:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:12,marginTop:20,marginBottom:25},
  kicker:{fontSize:10,color:"#537895",fontWeight:"800",letterSpacing:1.3},
  title:{fontSize:26,color:"#1B2B3B",fontWeight:"800",marginTop:7},
  panel:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5EAF0",borderRadius:16,padding:22},
  photo:{width:"100%",height:260,borderRadius:10,resizeMode:"cover",marginBottom:17},
  name:{fontSize:23,color:"#24384A",fontWeight:"800",marginBottom:15},
  info:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:"#EEF1F4"},
  infoLabel:{fontSize:11,color:"#7B8794",fontWeight:"700"},
  infoValue:{fontSize:15,color:"#344054",fontWeight:"700",marginTop:4},
  delivered:{color:"#23764A"},
  loading:{minHeight:240,alignItems:"center",justifyContent:"center"},
  actions:{gap:10,marginTop:22},
  deliverButton:{backgroundColor:"#245A85",paddingVertical:14,paddingHorizontal:18,borderRadius:10,alignItems:"center",justifyContent:"center"},
  deliverText:{fontSize:13,color:"#FFFFFF",fontWeight:"800"},
  photoButton:{borderWidth:1,borderColor:"#C9D6E2",paddingVertical:13,borderRadius:10,alignItems:"center"},
  photoButtonText:{fontSize:12,color:"#245A85",fontWeight:"800"},
  confirmBox:{backgroundColor:"#F0F6FB",borderRadius:12,padding:16,marginTop:20},
  confirmTitle:{fontSize:16,color:"#1D4F78",fontWeight:"800"},
  confirmText:{fontSize:12,color:"#4B647A",lineHeight:18,marginTop:6},
  confirmActions:{flexDirection:"row",gap:9,marginTop:15},
  cancelButton:{flex:1,borderWidth:1,borderColor:"#C9D6E2",borderRadius:9,paddingVertical:11,alignItems:"center"},
  cancelText:{fontSize:12,color:"#344054",fontWeight:"700"},
  backButton:{alignSelf:"flex-start",marginTop:23,paddingVertical:10},
  backText:{fontSize:12,color:"#245A85",fontWeight:"800"},
  error:{backgroundColor:"#FEF3F2",color:"#B42318",padding:12,borderRadius:8,fontSize:12,lineHeight:18,marginTop:15}
});
