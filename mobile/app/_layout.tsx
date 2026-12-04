import {
  Inter_300Light,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  useFonts,
} from "@expo-google-fonts/inter";
import { IrishGrover_400Regular } from "@expo-google-fonts/irish-grover";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { DogProvider } from "@/DogContext";
import { LiveProvider } from "@/LiveContext";
import { SessionProvider } from "@/SessionContext";

export { ScreenError as ErrorBoundary } from "@/components/ScreenError";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Inter_300Light,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    IrishGrover_400Regular,
  });
  const ready = loaded || !!error;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <LiveProvider>
      <SessionProvider>
        <DogProvider>
          <StatusBar style="auto" />
          <Stack screenOptions={{ headerShown: false }} />
        </DogProvider>
      </SessionProvider>
    </LiveProvider>
  );
}
