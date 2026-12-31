import { useRootStackOptions } from "@/features/app-shell/hooks/use-root-stack-options";
import "@/global.css";

import { useAppFonts } from "@/hooks/use-app-fonts";
import { RootProvider } from "@/providers/root";
import { Toaster } from "@/ui/toast";
import { PortalHost } from "@rn-primitives/portal";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { type FC } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Uniwind, withUniwind } from "uniwind";

Uniwind.setTheme("dark");
void SplashScreen.preventAutoHideAsync().catch(() => {});

const StyledGestureHandlerRootView = withUniwind(GestureHandlerRootView);

const RootLayout: FC = () => {
  const fontsReady = useAppFonts();
  const screenOptions = useRootStackOptions();
  if (!fontsReady) return null;
  return (
    <StyledGestureHandlerRootView className="flex-1 bg-background">
      <RootProvider>
        <StatusBar style="light" />
        <Stack screenOptions={screenOptions}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="+not-found" />
        </Stack>
        <PortalHost />
        <Toaster />
      </RootProvider>
    </StyledGestureHandlerRootView>
  );
};

export { AppErrorBoundary as ErrorBoundary } from "@/features/app-shell/components/error-boundary-screen";

export default RootLayout;
