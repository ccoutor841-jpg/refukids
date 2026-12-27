import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import AuthLogoutButton from "@/components/AuthLogoutButton";
import { listChildren, listRooms, type ChildRecord, type Room } from "@/services/refukidsApi";

export default function ListaCriancasWeb() {
  const router = useRouter();
  const { session } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomId, setRoomId] = useState("");
  const [children, setChildren] = useState<ChildRecord[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [loadingChildren, setLoadingChildren] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (!session) return;
    listRooms(session)
      .then((rows) => {
        if (!active) return;
        setRooms(rows);
        setRoomId((current) => current || rows[0]?.id || "");
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar as salas.");
      })
      .finally(() => { if (active) setLoadingRooms(false); });
    return () => { active = false; };
  }, [session]);

  useEffect(() => {
    let active = true;
    if (!session || !roomId) {
      setChildren([]);
      setLoadingChildren(false);
      return;
    }
    setLoadingChildren(true);
    setError("");
    listChildren(session, roomId)
      .then((rows) => { if (active) setChildren(rows); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar os cadastros."); })
      .finally(() => { if (active) setLoadingChildren(false); });
    return () => { active = false; };
  }, [session, roomId]);

  const currentRoom = rooms.find((room) => room.id === roomId);

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.topbar}>
        <View>
          <Text style={styles.kicker}>ÁREA REFÚGIO · REFUKIDS</Text>
          <Text style={styles.title}>Olá, {session?.user.full_name || "colaborador"}.</Text>
          <Text style={styles.subtitle}>Acompanhamento das crianças e das salas.</Text>
        </View>
        <AuthLogoutButton />
      </View>

      <View style={styles.toolbar}>
        <View>
          <Text style={styles.sectionTitle}>Crianças cadastradas</Text>
          <Text style={styles.muted}>{currentRoom ? currentRoom.name : "Selecione uma sala autorizada"}</Text>
        </View>
        <TouchableOpacity style={styles.primaryButton} onPress={() => router.push("/(tabs)/adicionar")}>
          <Text style={styles.primaryButtonText}>+ Cadastrar criança</Text>
        </TouchableOpacity>
      </View>

      {loadingRooms ? (
        <View style={styles.loading}><ActivityIndicator color="#245A85" /></View>
      ) : rooms.length > 0 ? (
        <View style={styles.roomList}>
          {rooms.map((room) => (
            <TouchableOpacity key={room.id} onPress={() => setRoomId(room.id)} style={[styles.roomChip, room.id === roomId && styles.roomChipActive]}>
              <Text style={[styles.roomText, room.id === roomId && styles.roomTextActive]}>{room.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : (
        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Nenhuma sala atribuída</Text>
          <Text style={styles.noticeText}>Peça ao administrador para aprovar seu cadastro e liberar o acesso à sala correspondente.</Text>
        </View>
      )}

      {error ? <View style={styles.error}><Text style={styles.errorText}>{error}</Text></View> : null}

      {loadingChildren ? (
        <View style={styles.loading}><ActivityIndicator color="#245A85" /><Text style={styles.loadingText}>Carregando cadastros...</Text></View>
      ) : children.length > 0 ? (
        <View style={styles.childrenGrid}>
          {children.map((child) => (
            <TouchableOpacity
              key={child.id}
              activeOpacity={0.88}
              style={styles.childCard}
              onPress={() => router.push({ pathname: "/detalhes/[id]", params: { id: child.id } })}
            >
              {child.photo_url ? <Image source={{ uri: child.photo_url }} style={styles.childPhoto} /> : <View style={styles.photoFallback}><Text style={styles.photoFallbackText}>Sem foto</Text></View>}
              <View style={styles.childInfo}>
                <Text style={styles.childNumber}>Nº {child.child_number}</Text>
                <Text style={styles.childName}>{child.name}</Text>
                <Text style={styles.childGuardian}>{child.guardian_name}</Text>
                <View style={[styles.statusPill, child.status === "delivered" && styles.statusDelivered]}>
                  <Text style={[styles.statusText, child.status === "delivered" && styles.statusDeliveredText]}>
                    {child.status === "delivered" ? "Entregue" : "Aguardando retirada"}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ) : roomId && !loadingChildren && !error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>Nenhuma criança cadastrada nesta sala</Text>
          <Text style={styles.emptyText}>Os novos cadastros aparecerão aqui para os colaboradores autorizados.</Text>
        </View>
      ) : null}

      <Text style={styles.footer}>Refukids · Acesso restrito à equipe autorizada</Text>
    </ScrollView>
  );
}

const styles=StyleSheet.create({
  page:{flex:1,backgroundColor:"#F3F6FA"},
  content:{width:"100%",maxWidth:1120,alignSelf:"center",padding:22,minHeight:"100%"},
  topbar:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:12,marginTop:20,marginBottom:34},
  kicker:{fontSize:11,color:"#537895",fontWeight:"800",letterSpacing:1.5},
  title:{fontSize:28,color:"#1B2B3B",fontWeight:"800",marginTop:8},
  subtitle:{fontSize:14,color:"#667085",marginTop:6},
  toolbar:{flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:14,marginBottom:18},
  sectionTitle:{fontSize:20,color:"#24384A",fontWeight:"800"},
  muted:{fontSize:12,color:"#7B8794",marginTop:5},
  primaryButton:{backgroundColor:"#245A85",paddingHorizontal:18,paddingVertical:13,borderRadius:10},
  primaryButtonText:{color:"#FFFFFF",fontWeight:"800",fontSize:13},
  roomList:{flexDirection:"row",flexWrap:"wrap",gap:9,marginBottom:20},
  roomChip:{paddingHorizontal:15,paddingVertical:9,borderRadius:30,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#DFE6ED"},
  roomChipActive:{backgroundColor:"#E6F0F7",borderColor:"#2F6796"},
  roomText:{fontSize:12,color:"#667085",fontWeight:"700"},
  roomTextActive:{color:"#1D4F78"},
  loading:{minHeight:180,alignItems:"center",justifyContent:"center",gap:10},
  loadingText:{fontSize:12,color:"#667085"},
  childrenGrid:{flexDirection:"row",flexWrap:"wrap",gap:14},
  childCard:{width: "48%",minWidth:160,maxWidth:330,flexGrow:1,backgroundColor:"#FFFFFF",borderRadius:14,borderWidth:1,borderColor:"#E6EBF0",overflow:"hidden"},
  childPhoto:{width:"100%",height:175,backgroundColor:"#EAF0F5"},
  photoFallback:{width:"100%",height:175,backgroundColor:"#EAF0F5",alignItems:"center",justifyContent:"center"},
  photoFallbackText:{fontSize:12,color:"#7B8794"},
  childInfo:{padding:13},
  childNumber:{fontSize:10,color:"#6686A0",fontWeight:"800"},
  childName:{fontSize:16,color:"#24384A",fontWeight:"800",marginTop:5},
  childGuardian:{fontSize:12,color:"#667085",marginTop:4},
  statusPill:{alignSelf:"flex-start",borderRadius:20,backgroundColor:"#FFF4E5",paddingHorizontal:9,paddingVertical:5,marginTop:10},
  statusDelivered:{backgroundColor:"#E8F5EE"},
  statusText:{fontSize:10,color:"#8A5B18",fontWeight:"800"},
  statusDeliveredText:{color:"#23764A"},
  empty:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5EAF0",borderRadius:16,padding:30,minHeight:230,alignItems:"center",justifyContent:"center"},
  emptyTitle:{fontSize:17,color:"#24384A",fontWeight:"800",textAlign:"center"},
  emptyText:{fontSize:13,color:"#667085",lineHeight:20,textAlign:"center",marginTop:8},
  notice:{padding:18,backgroundColor:"#EAF2F8",borderRadius:14,marginBottom:18},
  noticeTitle:{fontSize:14,color:"#1E4C70",fontWeight:"800"},
  noticeText:{fontSize:12,color:"#4B647A",lineHeight:19,marginTop:6},
  error:{padding:12,backgroundColor:"#FEF3F2",borderRadius:10,marginBottom:16},
  errorText:{color:"#B42318",fontSize:12,lineHeight:18},
  footer:{fontSize:11,color:"#98A2B3",textAlign:"center",marginTop:26,marginBottom:10}
});
