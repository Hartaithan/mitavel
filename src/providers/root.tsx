import { useNavigationTheme } from "@/hooks/use-navigation-theme";
import { usePersistenceFlush } from "@/hooks/use-persistence-flush";
import { QueryProvider } from "@/providers/query-provider";
import { ReadModelProvider } from "@/providers/read-model-provider";
import { ThemeProvider } from "expo-router";
import { type FC, type PropsWithChildren } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

const RootProvider: FC<PropsWithChildren> = ({ children }) => {
  const theme = useNavigationTheme();
  usePersistenceFlush();
  return (
    <SafeAreaProvider>
      <QueryProvider>
        <ReadModelProvider>
          <ThemeProvider value={theme}>{children}</ThemeProvider>
        </ReadModelProvider>
      </QueryProvider>
    </SafeAreaProvider>
  );
};

export { RootProvider };
