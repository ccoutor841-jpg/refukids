import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import AuthLogoutButton from "@/components/AuthLogoutButton";

export default function AdicionarCriancaWeb() {
  const router = useRouter();

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>REFUKIDS · CADASTRO</Text>
          <Text style={styles.title}>Cadastrar criança</Text>
          <Text style={styles.subtitle}>Registro de entrada na sala infantil.</Text>
        </View>
        <AuthLogoutButton />
      </View>
      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Cadastro protegido</Text>
        <Text style={styles.body}>
          O formulário definitivo será ativado junto com o banco centralizado e o armazenamento privado das fotografias. Assim, os dados não ficam presos ao navegador de um único celular e cada cadastro fica vinculado ao colaborador responsável.
        </Text>
        <Text style={styles.body}>
          Nesta etapa, não insira dados reais de crianças. A gravação ainda não está conectada.
        </Text>
        <TouchableOpacity style={styles.secondaryButton} onPress={() => router.replace("/")}>
          <Text style={styles.secondaryText}>Voltar para a listagem</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles=StyleSheet.create({
  page:{flex:1,backgroundColor:"#F3F6FA"},
  content:{width:"100%",maxWidth:900,alignSelf:"center",padding:22,minHeight:"100%"},
  header:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:12,marginTop:20,marginBottom:28},
  kicker:{fontSize:11,color:"#537895",fontWeight:"800",letterSpacing:1.5},
  title:{fontSize:27,color:"#1B2B3B",fontWeight:"800",marginTop:8},
  subtitle:{fontSize:14,color:"#667085",marginTop:6},
  panel:{backgroundColor:"#FFFFFF",borderWidth:1,borderColor:"#E5EAF0",borderRadius:16,padding:24},
  panelTitle:{fontSize:18,fontWeight:"800",color:"#24384A"},
  body:{fontSize:14,lineHeight:22,color:"#667085",marginTop:12},
  secondaryButton:{alignSelf:"flex-start",backgroundColor:"#245A85",paddingVertical:12,paddingHorizontal:17,borderRadius:9,marginTop:24},
  secondaryText:{fontSize:13,color:"#FFFFFF",fontWeight:"800"}
});
