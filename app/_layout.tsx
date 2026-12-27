import { DarkTheme, DefaultTheme, ThemeProvider } from "@react-navigation/native";
import React, { useEffect, useMemo } from "react";
import { Platform } from "react-native";
import "react-native-reanimated";

import FontAwesome from "@expo/vector-icons/FontAwesome";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { ActionSheetProvider } from "@expo/react-native-action-sheet";

import { drizzle } from "drizzle-orm/expo-sqlite";
import { SQLiteProvider, openDatabaseSync } from "expo-sqlite/next";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import migrations from "@/drizzle/migrations";

import { useColorScheme } from "@/components/useColorScheme";
import { DATABASE_NAME } from "@/constants/Database";
import { AuthProvider } from "@/contexts/AuthContext";
import AuthenticationGate from "@/components/AuthenticationGate";

export { ErrorBoundary } from "expo-router";

SplashScreen.preventAutoHideAsync();

export const unstable_settings = { initialRouteName: "(tabs)" };

export default function RootLayout() {
  const [loadedFont, errorFont] = useFonts({
    SpaceMono: require("@/assets/fonts/SpaceMono-Regular.ttf"),
    ...FontAwesome.font,
  });

  useEffect(() => {
    if (errorFont) throw errorFont;
  }, [errorFont]);

  if (!loadedFont) return null;

  // O navegador usa o layout web sem abrir o SQLite local do app nativo.
  if (Platform.OS === "web") return <WebRootLayout />;

  return <NativeRootLayout />;
}

function NativeRootLayout() {
  const colorScheme = useColorScheme();
  const expoDB = useMemo(
    () => openDatabaseSync(DATABASE_NAME, { enableChangeListener: true }),
    [],
  );
  const db = useMemo(() => drizzle(expoDB), [expoDB]);
  const { success, error } = useMigrations(db, migrations);

  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (success) SplashScreen.hideAsync();
  }, [success]);

  if (!success) return null;

  return (
    <SQLiteProvider databaseName={DATABASE_NAME}>
      <ActionSheetProvider>
        <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
          <Stack>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="detalhes/[id]" options={{ presentation: "modal" }} />
          </Stack>
        </ThemeProvider>
      </ActionSheetProvider>
    </SQLiteProvider>
  );
}

function WebRootLayout() {
  const colorScheme = useColorScheme();

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  return (
    <AuthProvider>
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
    </AuthProvider>
  );
}
