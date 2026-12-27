import React, { useEffect } from "react";
import { DarkTheme, DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import FontAwesome from "@expo/vector-icons/FontAwesome";
import * as SplashScreen from "expo-splash-screen";
import { AuthProvider } from "@/contexts/AuthContext";
import AuthenticationGate from "@/components/AuthenticationGate";
import { useColorScheme } from "@/components/useColorScheme";

SplashScreen.preventAutoHideAsync();

export default function WebRootLayout() {
  const [loadedFont] = useFonts({
    SpaceMono: require("@/assets/fonts/SpaceMono-Regular.ttf"),
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (loadedFont) SplashScreen.hideAsync();
  }, [loadedFont]);

  if (!loadedFont) return null;

  return (
    <AuthProvider>
      <WebNavigation />
    </AuthProvider>
  );
}

function WebNavigation() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AuthenticationGate>
        <Stack>
          <Stack.Screen name="acesso" options={{ headerShown: false }} />
          <Stack.Screen name="administracao" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="detalhes/[id]" options={{ title: "Detalhes da criança" }} />
        </Stack>
      </AuthenticationGate>
    </ThemeProvider>
  );
}
