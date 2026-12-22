// quick lil note: expo screen code lives here, so this is where mobile user flow happens.
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { AuthProvider } from "../context/AuthContext";

export default function RootLayout() {
  useEffect(() => {
    // Set browser tab title when running in Expo Web.
    if (typeof document !== "undefined") {
      document.title = "LinguaCoach";
    }
  }, []);

  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false }} />
      <StatusBar style="dark" />
    </AuthProvider>
  );
}