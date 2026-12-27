import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import AuthLogoutButton from "@/components/AuthLogoutButton";

export default function DetalhesCriancaWeb() {
  const router = useRouter();

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={styles.title}>Detalhes da criança</Text>
        <AuthLogoutButton />
      </View>
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Consulta de registro</Text>
        <Text style={styles.body}>
          Os detalhes, as fotografias e o histórico de retirada serão carregados do banco centralizado após a configuração das permissões de acesso.
        </Text>
        <TouchableOpacity style={styles.button} onPress={() => router.replace("/")}>
          <Text style={styles.buttonText}>Voltar para a listagem</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles=StyleSheet.create({
  page:{flex:1,backgroundColor:"#F3F6FA"},
  content:{width:"100%",maxWidth:900,alignSelf:"center",padding:22,minHeight:"100%"},
  header:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:20,marginBottom:25},
  title:{fontSize:25,color:"#1B2B3B",fontWeight:"800"},
  panel:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5EAF0",borderRadius:16,padding:24},
  panelTitle:{fontSize:18,fontWeight:"800",color:"#24384A"},
  body:{fontSize:14,lineHeight:22,color:"#667085",marginTop:12},
  button:{alignSelf:"flex-start",backgroundColor:"#245A85",paddingVertical:12,paddingHorizontal:17,borderRadius:9,marginTop:24},
  buttonText:{fontSize:13,color:"#FFFFFF",fontWeight:"800"}
});
