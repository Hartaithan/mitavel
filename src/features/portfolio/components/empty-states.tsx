import { ImportBackupButton } from "@/components/import-backup-button";
import { useT } from "@/i18n/hooks";
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerIcon,
  BannerTitle,
} from "@/ui/banner";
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
    <EmptyState testID="portfolio-error-fallback">
      <EmptyStateIcon>
        <Icon as={AlertTriangle} className="text-negative" />
      </EmptyStateIcon>
      <EmptyStateTitle>{t("portfolio.error.title")}</EmptyStateTitle>
      <EmptyStateDescription>
        {t("portfolio.error.description")}
      </EmptyStateDescription>
    </EmptyState>
  );
};

interface ReadErrorBannerProps {
  readonly className?: string;
}

export const ReadErrorBanner: FC<ReadErrorBannerProps> = ({ className }) => {
  const t = useT();
  return (
    <Banner
      variant="negative"
      testID="portfolio-error-banner"
      className={className}
    >
      <BannerIcon />
      <BannerContent>
        <BannerTitle>{t("portfolio.error.title")}</BannerTitle>
        <BannerDescription>
          {t("portfolio.error.description")}
        </BannerDescription>
      </BannerContent>
    </Banner>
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
    <EmptyState
      testID="portfolio-empty-fallback"
      className="mx-auto mt-4 w-full max-w-xl sm:mt-8"
    >
      <EmptyStateIcon>
        <Icon as={Wallet} className="text-ring" />
      </EmptyStateIcon>
      <EmptyStateTitle>
        {t("portfolio.empty.noInstrumentsTitle")}
      </EmptyStateTitle>
      <EmptyStateDescription>
        {t("portfolio.empty.noInstrumentsDescription")}
      </EmptyStateDescription>
      <EmptyStateActions className="w-full flex-col sm:w-auto sm:flex-row">
        <Button
          className="h-auto min-h-11 w-full rounded-xl px-5 sm:h-auto sm:w-auto lg:h-10 lg:min-h-10"
          onPress={onAddInstrument}
        >
          <Icon
            as={Plus}
            aria-hidden={true}
            className="size-4 text-primary-foreground"
          />
          <Text>{t("portfolio.empty.addFirstInstrument")}</Text>
        </Button>
        <ImportBackupButton className="h-auto w-full sm:h-auto sm:w-auto lg:h-10" />
      </EmptyStateActions>
    </EmptyState>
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
    <EmptyState testID="portfolio-no-matches-fallback">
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
          className="min-h-11 rounded-xl border border-border px-4 lg:h-9 lg:min-h-9"
          onPress={onClearFilters}
        >
          <Text>{t("portfolio.empty.clearFilters")}</Text>
        </Button>
      </EmptyStateActions>
    </EmptyState>
  );
};

export const SummaryLoadingState: FC = () => {
  const t = useT();
  return (
    <View
      testID="portfolio-summary-loading"
      role="status"
      accessibilityLabel={t("portfolio.summary.loadingLabel")}
      className="gap-4 rounded-2xl bg-card/60 p-5"
    >
      <View className="h-4 w-28 rounded-md bg-secondary/70" />
      <View className="h-10 w-52 rounded-lg bg-secondary/80" />
      <View className="flex-row gap-4 pt-1">
        <View className="h-12 flex-1 rounded-lg bg-secondary/60" />
        <View className="h-12 flex-1 rounded-lg bg-secondary/60" />
      </View>
    </View>
  );
};

export const LoadingState: FC = () => (
  <View
    testID="portfolio-loading-state"
    role="status"
    className="items-center justify-center py-12"
  >
    <ActivityIndicator />
  </View>
);
