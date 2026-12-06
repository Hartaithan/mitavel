import "@/global.css";

import { PortalHost } from "@rn-primitives/portal";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { FC } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Uniwind, withUniwind } from "uniwind";

Uniwind.setTheme("dark");

const StyledGestureHandlerRootView = withUniwind(GestureHandlerRootView);

const RootLayout: FC = () => (
  <StyledGestureHandlerRootView className="flex-1 bg-background">
    <SafeAreaProvider>
      <ThemeProvider value={DarkTheme}>
        <StatusBar style="light" />
        <Stack />
        <PortalHost />
      </ThemeProvider>
    </SafeAreaProvider>
  </StyledGestureHandlerRootView>
);

export default RootLayout;
