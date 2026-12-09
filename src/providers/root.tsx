import { useNavigationTheme } from "@/hooks/use-navigation-theme";
import { ThemeProvider } from "expo-router";
import { type FC, type PropsWithChildren } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

const RootProvider: FC<PropsWithChildren> = ({ children }) => {
  const theme = useNavigationTheme();
  return (
    <SafeAreaProvider>
      <ThemeProvider value={theme}>{children}</ThemeProvider>
    </SafeAreaProvider>
  );
};

export { RootProvider };
