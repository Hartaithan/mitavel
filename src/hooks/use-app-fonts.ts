import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef } from "react";

const APP_FONTS = {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
};

const useAppFonts = (): boolean => {
  const [fontsLoaded, fontError] = useFonts(APP_FONTS);
  const fontsReady = Boolean(fontsLoaded || fontError);
  const hasSettled = useRef(false);

  useEffect(() => {
    if (!fontsReady || hasSettled.current) return;
    hasSettled.current = true;
    if (fontError) console.error("Failed to load app fonts:", fontError);
    void SplashScreen.hideAsync().catch(() => {});
  }, [fontsReady, fontError]);

  return fontsReady;
};

export { useAppFonts };
