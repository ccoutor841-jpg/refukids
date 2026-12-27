import React, { useEffect, useState } from "react";
import {
  ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import AuthLogoutButton from "@/components/AuthLogoutButton";
import { useAuth } from "@/contexts/AuthContext";
import { createChild, listRooms, type Room } from "@/services/refukidsApi";

export default function AdicionarCriancaWeb() {
  const router = useRouter();
  const { session } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomId, setRoomId] = useState("");
  const [name, setName] = useState("");
  const [guardian, setGuardian] = useState("");
  const [phone, setPhone] = useState("");
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [loadingRooms, setLoadingRooms] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let active = true;
    if (!session) return;
    listRooms(session)
      .then((rows) => {
        if (!active) return;
        setRooms(rows);
        setRoomId(rows[0]?.id || "");
      })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Não foi possível carregar as salas."); })
      .finally(() => { if (active) setLoadingRooms(false); });
    return () => { active = false; };
  }, [session]);

  async function choosePhoto() {
    setError("");
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) setPhoto(result.assets[0]);
  }

  async function save() {
    setError("");
    setSuccess("");
    if (!session || !roomId || !name.trim() || !guardian.trim() || !phone.trim() || !photo) {
      setError("Preencha todos os campos, selecione uma sala e escolha uma fotografia.");
      return;
    }

    setSaving(true);
    try {
      const fileResponse = await fetch(photo.uri);
      if (!fileResponse.ok) throw new Error("Não foi possível ler a fotografia selecionada.");
      const file = await fileResponse.blob();
      const mimeType = photo.mimeType || file.type || "image/jpeg";

      const saved = await createChild(session, {
        room_id: roomId,
        name: name.trim(),
        guardian_name: guardian.trim(),
        guardian_phone: phone.replace(/\D/g, ""),
      }, file, mimeType);

      setSuccess(`Cadastro nº ${saved.child_number} realizado com sucesso.`);
      router.replace({ pathname: "/detalhes/[id]", params: { id: saved.id } });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar o cadastro.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>REFUKIDS · CADASTRO</Text>
          <Text style={styles.title}>Cadastrar criança</Text>
          <Text style={styles.subtitle}>O cadastro será registrado com seu usuário e a sala selecionada.</Text>
        </View>
        <AuthLogoutButton />
      </View>

      <View style={styles.panel}>
        <Text style={styles.label}>Sala</Text>
        {loadingRooms ? <ActivityIndicator color="#245A85" /> : rooms.length ? (
          <View style={styles.rooms}>
            {rooms.map((room) => (
              <TouchableOpacity key={room.id} onPress={() => setRoomId(room.id)} style={[styles.room, roomId === room.id && styles.roomActive]}>
                <Text style={[styles.roomText, roomId === room.id && styles.roomTextActive]}>{room.name}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : <Text style={styles.hint}>Nenhuma sala está liberada para sua conta. Solicite a atribuição ao administrador.</Text>}

        <Text style={styles.label}>Nome completo da criança</Text>
        <TextInput value={name} onChangeText={setName} placeholder="Nome da criança" placeholderTextColor="#98A2B3" style={styles.input} />

        <Text style={styles.label}>Nome do responsável legal</Text>
        <TextInput value={guardian} onChangeText={setGuardian} placeholder="Nome do responsável" placeholderTextColor="#98A2B3" style={styles.input} />

        <Text style={styles.label}>Celular do responsável</Text>
        <TextInput value={phone} onChangeText={setPhone} placeholder="(91) 99999-9999" placeholderTextColor="#98A2B3" keyboardType="phone-pad" style={styles.input} />

        <Text style={styles.label}>Fotografia da criança</Text>
        {photo ? <Image source={{ uri: photo.uri }} style={styles.photoPreview} /> : null}
        <TouchableOpacity onPress={choosePhoto} style={styles.photoButton}>
          <Text style={styles.photoButtonText}>{photo ? "Trocar fotografia" : "Selecionar fotografia"}</Text>
        </TouchableOpacity>

        <Text style={styles.privacyNote}>
          A fotografia será enviada ao armazenamento privado do Refukids e ficará acessível apenas aos usuários autorizados para a sala.
        </Text>

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {success ? <Text style={styles.success}>{success}</Text> : null}

        <TouchableOpacity disabled={saving || !rooms.length} onPress={save} style={[styles.submit, (saving || !rooms.length) && styles.disabled]}>
          {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.submitText}>Salvar cadastro</Text>}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles=StyleSheet.create({
  page:{flex:1,backgroundColor:"#F3F6FA"},
  content:{width:"100%",maxWidth:820,alignSelf:"center",padding:22,minHeight:"100%"},
  header:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:12,marginTop:20,marginBottom:26},
  kicker:{fontSize:11,color:"#537895",fontWeight:"800",letterSpacing:1.5},
  title:{fontSize:27,color:"#1B2B3B",fontWeight:"800",marginTop:8},
  subtitle:{fontSize:13,color:"#667085",marginTop:6,lineHeight:19},
  panel:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5EAF0",borderRadius:16,padding:22},
  label:{fontSize:13,color:"#344054",fontWeight:"700",marginTop:15,marginBottom:8},
  rooms:{flexDirection:"row",flexWrap:"wrap",gap:8},
  room:{paddingHorizontal:13,paddingVertical:9,borderRadius:25,backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#DFE6ED"},
  roomActive:{backgroundColor:"#E6F0F7",borderColor:"#2F6796"},
  roomText:{fontSize:12,color:"#667085",fontWeight:"700"},
  roomTextActive:{color:"#1D4F78"},
  input:{height:49,borderWidth:1,borderColor:"#D8E0E8",borderRadius:10,paddingHorizontal:13,color:"#1D2939",fontSize:14,backgroundColor:"#FFFFFF"},
  hint:{fontSize:12,color:"#7B8794",lineHeight:18},
  photoPreview:{width:"100%",height:230,resizeMode:"cover",borderRadius:10,marginBottom:10},
  photoButton:{borderWidth:1,borderColor:"#C9D6E2",borderRadius:10,paddingVertical:13,alignItems:"center"},
  photoButtonText:{color:"#245A85",fontSize:13,fontWeight:"800"},
  privacyNote:{fontSize:11,color:"#7B8794",lineHeight:17,marginTop:12},
  error:{color:"#B42318",backgroundColor:"#FEF3F2",padding:11,borderRadius:8,fontSize:12,marginTop:15},
  success:{color:"#23764A",backgroundColor:"#E8F5EE",padding:11,borderRadius:8,fontSize:12,marginTop:15},
  submit:{height:51,backgroundColor:"#245A85",borderRadius:10,alignItems:"center",justifyContent:"center",marginTop:20},
  disabled:{opacity:0.55},
  submitText:{color:"#FFFFFF",fontSize:14,fontWeight:"800"}
});
