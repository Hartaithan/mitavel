import { APP_FONTS } from "@/constants/fonts";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useRef } from "react";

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
