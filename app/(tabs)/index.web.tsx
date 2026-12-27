import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "@/contexts/AuthContext";
import AuthLogoutButton from "@/components/AuthLogoutButton";

export default function ListaCriancasWeb() {
  const router = useRouter();
  const { session } = useAuth();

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
          <Text style={styles.muted}>Os registros serão exibidos após a conexão do banco compartilhado.</Text>
        </View>
        <TouchableOpacity style={styles.primaryButton} onPress={() => router.push("/(tabs)/adicionar")}>
          <Text style={styles.primaryButtonText}>+ Cadastrar criança</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.empty}>
        <View style={styles.emptyIcon}><Text style={styles.emptyIconText}>RK</Text></View>
        <Text style={styles.emptyTitle}>A lista de crianças aparecerá aqui</Text>
        <Text style={styles.emptyText}>
          A área de acesso já está preparada. Antes de receber dados reais, vamos conectar o banco centralizado e o armazenamento privado das fotografias, para que os cadastros sejam compartilhados com segurança entre os dispositivos autorizados.
        </Text>
      </View>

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
  toolbar:{flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:14,marginBottom:20},
  sectionTitle:{fontSize:20,color:"#24384A",fontWeight:"800"},
  muted:{fontSize:12,color:"#7B8794",marginTop:5},
  primaryButton:{backgroundColor:"#245A85",paddingHorizontal:18,paddingVertical:13,borderRadius:10},
  primaryButtonText:{color:"#FFFFFF",fontWeight:"800",fontSize:13},
  empty:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5EAF0",borderRadius:18,padding:30,minHeight:300,alignItems:"center",justifyContent:"center"},
  emptyIcon:{width:58,height:58,borderRadius:18,backgroundColor:"#EAF2F8",alignItems:"center",justifyContent:"center"},
  emptyIconText:{fontSize:19,color:"#245A85",fontWeight:"900"},
  emptyTitle:{fontSize:18,color:"#24384A",fontWeight:"800",textAlign:"center",marginTop:18},
  emptyText:{fontSize:13,color:"#667085",lineHeight:21,textAlign:"center",maxWidth:620,marginTop:9},
  footer:{fontSize:11,color:"#98A2B3",textAlign:"center",marginTop:25,marginBottom:10}
});
