import { RecoveryHeroGlow } from "@/features/app-shell/components/recovery-hero-glow";
import {
  RecoveryHeroButton,
  RecoveryHeroLayout,
} from "@/features/app-shell/components/recovery-hero-layout";
import { useT } from "@/i18n/hooks";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import type { ErrorBoundaryProps } from "expo-router";
import { RotateCcw } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

const getDevMessage = (error: Error): string | null => {
  if (typeof __DEV__ === "undefined" || !__DEV__) return null;
  const message = error.message.trim();
  return message.length > 0 ? message : null;
};

export const AppErrorBoundary: FC<ErrorBoundaryProps> = ({ error, retry }) => {
  const t = useT();
  const message = getDevMessage(error);

  const handleRetry = () => {
    try {
      void Promise.resolve(retry()).catch(() => {});
    } catch {
      // ignore synchronous retry failures inside the error boundary
    }
  };

  return (
    <View
      testID="error-boundary-screen"
      role="alert"
      className="relative flex-1 justify-center overflow-hidden bg-background px-4 sm:px-7 lg:px-8 xl:px-10"
    >
      <RecoveryHeroGlow tone="negative" />
      <RecoveryHeroLayout
        testID="error-boundary-hero"
        title={t("errorBoundary.title")}
        description={t("errorBoundary.description")}
        message={message}
      >
        <RecoveryHeroButton onPress={handleRetry}>
          <Icon
            as={RotateCcw}
            aria-hidden={true}
            className="size-4 text-primary-foreground"
          />
          <Text>{t("errorBoundary.retry")}</Text>
        </RecoveryHeroButton>
      </RecoveryHeroLayout>
    </View>
  );
};
