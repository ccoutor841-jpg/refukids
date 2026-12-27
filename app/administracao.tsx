import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import {
  listAuditEvents, listCollaboratorRoomIds, listProfiles, listRooms,
  setCollaboratorRooms, setCollaboratorStatus,
  type AuditEvent, type CollaboratorProfile, type Room,
} from "@/services/refukidsApi";

export default function Administracao() {
  const router = useRouter();
  const { session, signOut } = useAuth();
  const [profiles, setProfiles] = useState<CollaboratorProfile[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [roomSelections, setRoomSelections] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const refresh = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    setError("");
    try {
      const [profileRows, roomRows, eventRows] = await Promise.all([
        listProfiles(session),
        listRooms(session),
        listAuditEvents(session),
      ]);
      const collaborators = profileRows.filter((profile) => profile.role === "collaborator");
      const roomPairs = await Promise.all(collaborators.map(async (profile) => ({
        id: profile.id,
        roomIds: await listCollaboratorRoomIds(session, profile.id),
      })));
      const selected: Record<string, string[]> = {};
      roomPairs.forEach((pair) => { selected[pair.id] = pair.roomIds; });

      setProfiles(profileRows);
      setRooms(roomRows);
      setEvents(eventRows);
      setRoomSelections(selected);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível carregar o painel administrativo.");
    } finally {
      setLoading(false);
    }
  }, [session]);

  useEffect(() => { refresh(); }, [refresh]);

  async function sair() {
    await signOut();
    router.replace("/acesso");
  }

  function toggleRoom(userId: string, roomId: string) {
    setRoomSelections((current) => {
      const selected = current[userId] || [];
      const next = selected.includes(roomId)
        ? selected.filter((id) => id !== roomId)
        : [...selected, roomId];
      return { ...current, [userId]: next };
    });
  }

  async function approve(profile: CollaboratorProfile) {
    if (!session) return;
    const selectedRooms = roomSelections[profile.id] || [];
    if (selectedRooms.length === 0) {
      setError("Selecione pelo menos uma sala antes de aprovar o colaborador.");
      return;
    }

    setSavingId(profile.id);
    setError("");
    setSuccess("");
    try {
      await setCollaboratorRooms(session, profile.id, selectedRooms);
      await setCollaboratorStatus(session, profile.id, "active");
      setSuccess(`${profile.full_name} foi aprovado(a) e recebeu acesso às salas selecionadas.`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível aprovar o colaborador.");
    } finally {
      setSavingId("");
    }
  }

  async function changeStatus(profile: CollaboratorProfile, status: "active" | "blocked") {
    if (!session) return;
    setSavingId(profile.id);
    setError("");
    setSuccess("");
    try {
      await setCollaboratorStatus(session, profile.id, status);
      setSuccess(status === "blocked" ? `${profile.full_name} foi bloqueado(a).` : `${profile.full_name} foi reativado(a).`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível atualizar o colaborador.");
    } finally {
      setSavingId("");
    }
  }

  const adminName = session?.user.full_name || "Administrador";
  const pending = profiles.filter((profile) => profile.role === "collaborator" && profile.status === "pending");
  const active = profiles.filter((profile) => profile.role === "collaborator" && profile.status === "active");
  const blocked = profiles.filter((profile) => profile.role === "collaborator" && profile.status === "blocked");
  const profileById = Object.fromEntries(profiles.map((profile) => [profile.id, profile.full_name || profile.username]));
  const roomById = Object.fromEntries(rooms.map((room) => [room.id, room.name]));

  const eventLabel = (event: AuditEvent) => {
    if (event.action === "child_registered") return "Criança cadastrada";
    if (event.action === "child_delivered") return "Entrega registrada";
    return "Cadastro atualizado";
  };

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>ÁREA REFÚGIO · REFUKIDS</Text>
          <Text style={styles.title}>Painel administrativo</Text>
          <Text style={styles.greeting}>Olá, {adminName}.</Text>
        </View>
        <TouchableOpacity onPress={sair} style={styles.logout}><Text style={styles.logoutText}>Sair</Text></TouchableOpacity>
      </View>

      <View style={styles.stats}>
        <View style={styles.statCard}><Text style={styles.statNumber}>{pending.length}</Text><Text style={styles.statLabel}>Aguardando aprovação</Text></View>
        <View style={styles.statCard}><Text style={styles.statNumber}>{active.length}</Text><Text style={styles.statLabel}>Colaboradores ativos</Text></View>
        <View style={styles.statCard}><Text style={styles.statNumber}>{rooms.length}</Text><Text style={styles.statLabel}>Salas cadastradas</Text></View>
      </View>

      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      {success ? <Text style={styles.success}>{success}</Text> : null}

      {loading ? <View style={styles.loading}><ActivityIndicator size="large" color="#245A85" /><Text style={styles.loadingText}>Carregando informações...</Text></View> : (
        <>
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Solicitações de acesso</Text>
              <Text style={styles.count}>{pending.length}</Text>
            </View>
            {pending.length === 0 ? <Text style={styles.emptyText}>Não há colaboradores aguardando aprovação.</Text> : pending.map((profile) => (
              <View key={profile.id} style={styles.profileCard}>
                <Text style={styles.profileName}>{profile.full_name}</Text>
                <Text style={styles.profileMeta}>CPF cadastrado · Telefone: {profile.contact_phone || "não informado"}</Text>
                <Text style={styles.profileMeta}>Solicitação: {new Date(profile.created_at).toLocaleString("pt-BR")}</Text>
                <Text style={styles.roomLabel}>Liberar acesso às salas</Text>
                <View style={styles.rooms}>
                  {rooms.map((room) => {
                    const checked = (roomSelections[profile.id] || []).includes(room.id);
                    return (
                      <TouchableOpacity key={room.id} onPress={() => toggleRoom(profile.id, room.id)} style={[styles.roomChip, checked && styles.roomChipSelected]}>
                        <Text style={[styles.roomChipText, checked && styles.roomChipTextSelected]}>{checked ? "✓ " : ""}{room.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TouchableOpacity disabled={savingId === profile.id} onPress={() => approve(profile)} style={[styles.approveButton, savingId === profile.id && styles.disabled]}>
                  {savingId === profile.id ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.approveText}>Aprovar colaborador</Text>}
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Colaboradores ativos</Text>
            {active.length === 0 ? <Text style={styles.emptyText}>Nenhum colaborador ativo.</Text> : active.map((profile) => (
              <View key={profile.id} style={styles.profileCard}>
                <View style={styles.profileRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.profileName}>{profile.full_name}</Text>
                    <Text style={styles.profileMeta}>{profile.contact_phone || profile.username}</Text>
                    <Text style={styles.profileMeta}>Salas: {(roomSelections[profile.id] || []).map((id) => roomById[id] || "Sala").join(", ") || "Nenhuma"}</Text>
                  </View>
                  <TouchableOpacity disabled={savingId === profile.id} onPress={() => changeStatus(profile, "blocked")} style={styles.blockButton}>
                    <Text style={styles.blockText}>{savingId === profile.id ? "..." : "Bloquear"}</Text>
                  </TouchableOpacity>
                </View>
                <Text style={styles.roomLabel}>Alterar salas autorizadas</Text>
                <View style={styles.rooms}>
                  {rooms.map((room) => {
                    const checked = (roomSelections[profile.id] || []).includes(room.id);
                    return (
                      <TouchableOpacity key={room.id} onPress={() => toggleRoom(profile.id, room.id)} style={[styles.roomChip, checked && styles.roomChipSelected]}>
                        <Text style={[styles.roomChipText, checked && styles.roomChipTextSelected]}>{checked ? "✓ " : ""}{room.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TouchableOpacity disabled={savingId === profile.id} onPress={async () => {
                  if (!session) return;
                  setSavingId(profile.id);
                  setError("");
                  try {
                    await setCollaboratorRooms(session, profile.id, roomSelections[profile.id] || []);
                    setSuccess(`Salas de ${profile.full_name} atualizadas.`);
                    await refresh();
                  } catch (cause) {
                    setError(cause instanceof Error ? cause.message : "Não foi possível atualizar as salas.");
                  } finally {
                    setSavingId("");
                  }
                }} style={styles.saveRoomsButton}>
                  <Text style={styles.saveRoomsText}>Salvar salas</Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Colaboradores bloqueados</Text>
            {blocked.length === 0 ? <Text style={styles.emptyText}>Nenhum colaborador bloqueado.</Text> : blocked.map((profile) => (
              <View key={profile.id} style={styles.profileCard}>
                <View style={styles.profileRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.profileName}>{profile.full_name}</Text>
                    <Text style={styles.profileMeta}>{profile.contact_phone || profile.username}</Text>
                  </View>
                  <TouchableOpacity disabled={savingId === profile.id} onPress={() => changeStatus(profile, "active")} style={styles.unblockButton}>
                    <Text style={styles.unblockText}>{savingId === profile.id ? "..." : "Reativar"}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Histórico de atividades</Text>
            {events.length === 0 ? <Text style={styles.emptyText}>Os cadastros e entregas registrados aparecerão aqui.</Text> : events.map((event) => (
              <View key={event.id} style={styles.eventRow}>
                <View style={styles.eventMark} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.eventTitle}>{eventLabel(event)}</Text>
                  <Text style={styles.eventMeta}>Por {profileById[event.actor_id] || event.actor_id.slice(0, 8)} · {roomById[event.room_id] || "Sala"}</Text>
                  <Text style={styles.eventDate}>{new Date(event.created_at).toLocaleString("pt-BR")}</Text>
                </View>
              </View>
            ))}
          </View>
        </>
      )}

      <Text style={styles.footer}>Refukids · Administração e auditoria</Text>
    </ScrollView>
  );
}

const styles=StyleSheet.create({
  page:{flex:1,backgroundColor:"#F3F6FA"},
  content:{width:"100%",maxWidth:1120,alignSelf:"center",padding:22,minHeight:"100%"},
  header:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:14,marginTop:22,marginBottom:25},
  kicker:{color:"#537895",fontSize:11,fontWeight:"800",letterSpacing:1.7},
  title:{color:"#1B2B3B",fontSize:29,fontWeight:"800",marginTop:8},
  greeting:{color:"#667085",fontSize:14,marginTop:7},
  logout:{borderWidth:1,borderColor:"#D5DEE7",borderRadius:10,paddingVertical:10,paddingHorizontal:18,backgroundColor:"#FFFFFF"},
  logoutText:{color:"#344054",fontSize:13,fontWeight:"700"},
  stats:{flexDirection:"row",flexWrap:"wrap",gap:12,marginBottom:20},
  statCard:{flex:1,minWidth:150,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E6EBF0",borderRadius:13,padding:16},
  statNumber:{color:"#245A85",fontSize:26,fontWeight:"800"},
  statLabel:{color:"#667085",fontSize:11,marginTop:5},
  section:{marginBottom:22},
  sectionHead:{flexDirection:"row",alignItems:"center",gap:9,marginBottom:10},
  sectionTitle:{fontSize:18,color:"#24384A",fontWeight:"800",marginBottom:11},
  count:{backgroundColor:"#EAF2F8",color:"#245A85",fontWeight:"800",fontSize:11,paddingHorizontal:8,paddingVertical:4,borderRadius:20},
  profileCard:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E6EBF0",borderRadius:13,padding:16,marginBottom:11},
  profileName:{fontSize:15,color:"#24384A",fontWeight:"800"},
  profileMeta:{fontSize:11,color:"#7B8794",marginTop:4},
  roomLabel:{fontSize:12,color:"#344054",fontWeight:"800",marginTop:14,marginBottom:8},
  rooms:{flexDirection:"row",flexWrap:"wrap",gap:7},
  roomChip:{borderWidth:1,borderColor:"#DCE3EA",borderRadius:20,paddingHorizontal:10,paddingVertical:7,backgroundColor:"#FFFFFF"},
  roomChipSelected:{backgroundColor:"#E7F1F8",borderColor:"#2F6796"},
  roomChipText:{fontSize:10,color:"#667085",fontWeight:"700"},
  roomChipTextSelected:{color:"#1D4F78"},
  approveButton:{backgroundColor:"#245A85",borderRadius:9,paddingVertical:12,alignItems:"center",marginTop:14},
  approveText:{color:"#FFFFFF",fontSize:12,fontWeight:"800"},
  disabled:{opacity:0.6},
  blockButton:{borderWidth:1,borderColor:"#F1C6C3",borderRadius:8,paddingVertical:8,paddingHorizontal:12},
  blockText:{color:"#B42318",fontSize:11,fontWeight:"800"},
  unblockButton:{borderWidth:1,borderColor:"#A8D5BA",borderRadius:8,paddingVertical:8,paddingHorizontal:12},
  unblockText:{color:"#23764A",fontSize:11,fontWeight:"800"},
  profileRow:{flexDirection:"row",alignItems:"center",gap:12},
  saveRoomsButton:{alignSelf:"flex-start",paddingVertical:9,paddingHorizontal:12,backgroundColor:"#EDF3F8",borderRadius:8,marginTop:12},
  saveRoomsText:{color:"#245A85",fontSize:11,fontWeight:"800"},
  eventRow:{flexDirection:"row",gap:12,backgroundColor:"#FFFFFF",borderRadius:10,padding:13,marginBottom:8},
  eventMark:{width:8,height:8,borderRadius:8,backgroundColor:"#5D91B7",marginTop:5},
  eventTitle:{fontSize:12,color:"#344054",fontWeight:"800"},
  eventMeta:{fontSize:11,color:"#667085",marginTop:4},
  eventDate:{fontSize:10,color:"#98A2B3",marginTop:4},
  emptyText:{fontSize:12,color:"#7B8794",lineHeight:18,backgroundColor:"#FFFFFF",padding:16,borderRadius:10},
  loading:{minHeight:180,alignItems:"center",justifyContent:"center",gap:10},
  loadingText:{fontSize:12,color:"#667085"},
  error:{color:"#B42318",backgroundColor:"#FEF3F2",padding:11,borderRadius:8,fontSize:12,lineHeight:17,marginBottom:14},
  success:{color:"#23764A",backgroundColor:"#E8F5EE",padding:11,borderRadius:8,fontSize:12,lineHeight:17,marginBottom:14},
  footer:{fontSize:11,color:"#98A2B3",textAlign:"center",marginTop:20,marginBottom:10}
});
