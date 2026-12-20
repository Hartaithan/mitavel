import { useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateIcon,
  EmptyStateTitle,
} from "@/ui/empty-state";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { AlertTriangle, Plus, SearchX, Wallet } from "lucide-react-native";
import type { FC } from "react";
import { ActivityIndicator, View } from "react-native";

export const ErrorFallback: FC = () => {
  const t = useT();
  return (
    <EmptyState>
      <EmptyStateIcon>
        <Icon as={AlertTriangle} />
      </EmptyStateIcon>
      <EmptyStateTitle>{t("portfolio.error.title")}</EmptyStateTitle>
      <EmptyStateDescription>
        {t("portfolio.error.description")}
      </EmptyStateDescription>
    </EmptyState>
  );
};

interface EmptyPortfolioFallbackProps {
  readonly onAddInstrument: () => void;
}

export const EmptyPortfolioFallback: FC<EmptyPortfolioFallbackProps> = ({
  onAddInstrument,
}) => {
  const t = useT();
  return (
    <View className="mx-auto w-full max-w-xl pt-4 sm:pt-8">
      <EmptyState>
        <EmptyStateIcon>
          <Icon as={Wallet} className="text-ring" />
        </EmptyStateIcon>
        <EmptyStateTitle>
          {t("portfolio.empty.noInstrumentsTitle")}
        </EmptyStateTitle>
        <EmptyStateDescription>
          {t("portfolio.empty.noInstrumentsDescription")}
        </EmptyStateDescription>
        <EmptyStateActions>
          <Button onPress={onAddInstrument}>
            <Icon as={Plus} className="size-4 text-primary-foreground" />
            <Text>{t("portfolio.empty.addInstrument")}</Text>
          </Button>
        </EmptyStateActions>
      </EmptyState>
    </View>
  );
};

interface NoMatchesFallbackProps {
  readonly onClearFilters: () => void;
}

export const NoMatchesFallback: FC<NoMatchesFallbackProps> = ({
  onClearFilters,
}) => {
  const t = useT();
  return (
    <EmptyState>
      <EmptyStateIcon>
        <Icon as={SearchX} />
      </EmptyStateIcon>
      <EmptyStateTitle>{t("portfolio.empty.noMatchesTitle")}</EmptyStateTitle>
      <EmptyStateDescription>
        {t("portfolio.empty.noMatchesDescription")}
      </EmptyStateDescription>
      <EmptyStateActions>
        <Button
          variant="secondary"
          className="border border-border"
          onPress={onClearFilters}
        >
          <Text>{t("portfolio.empty.clearFilters")}</Text>
        </Button>
      </EmptyStateActions>
    </EmptyState>
  );
};

export const LoadingState: FC = () => (
  <View className="items-center justify-center py-12">
    <ActivityIndicator />
  </View>
);
