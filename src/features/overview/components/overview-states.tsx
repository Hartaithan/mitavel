import { useT } from "@/i18n/hooks";
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerIcon,
} from "@/ui/banner";
import {
  EmptyState,
  EmptyStateDescription,
  EmptyStateIcon,
  EmptyStateTitle,
} from "@/ui/empty-state";
import { Icon } from "@/ui/icon";
import { AlertTriangle } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

export const OverviewLoadingSkeleton: FC = () => {
  const t = useT();
  return (
    <View
      testID="overview-loading-skeleton"
      role="status"
      accessibilityLabel={t("overview.states.loadingLabel")}
      className="flex-col gap-8 lg:flex-row lg:items-start xl:gap-12"
    >
      <View className="min-w-0 gap-5 lg:flex-1">
        <View className="gap-3">
          <View className="h-4 w-44 rounded-md bg-secondary/70" />
          <View className="h-12 w-64 rounded-lg bg-secondary/80" />
          <View className="h-4 w-56 rounded-md bg-secondary/60" />
        </View>

        <View className="gap-3">
          <View className="flex-row items-center justify-between gap-3">
            <View className="h-5 w-28 rounded-md bg-secondary/70" />
            <View className="h-8 w-36 rounded-full bg-secondary/60" />
          </View>
          <View className="h-60 rounded-2xl bg-card/60" />
          <View className="flex-row items-center justify-between gap-3">
            <View className="h-8 w-44 rounded-full bg-secondary/60" />
            <View className="h-4 w-28 rounded-md bg-secondary/50" />
          </View>
        </View>

        <View className="gap-4 border-t border-border-subtle pt-5">
          <View className="h-4 w-60 rounded-md bg-secondary/70" />
          <View className="flex-row gap-4">
            <View className="h-14 flex-1 rounded-lg bg-secondary/60" />
            <View className="h-14 flex-1 rounded-lg bg-secondary/60" />
          </View>
        </View>
      </View>
    </View>
  );
};

export const OverviewErrorFallback: FC = () => {
  const t = useT();

  return (
    <EmptyState testID="overview-error-fallback">
      <EmptyStateIcon>
        <Icon as={AlertTriangle} className="text-negative" />
      </EmptyStateIcon>
      <EmptyStateTitle>{t("overview.states.errorTitle")}</EmptyStateTitle>
      <EmptyStateDescription>
        {t("overview.states.errorDescription")}
      </EmptyStateDescription>
    </EmptyState>
  );
};

interface OverviewReadErrorBannerProps {
  readonly className?: string;
}

export const OverviewReadErrorBanner: FC<OverviewReadErrorBannerProps> = ({
  className,
}) => {
  const t = useT();

  return (
    <Banner
      variant="negative"
      testID="overview-read-error-banner"
      className={className}
    >
      <BannerIcon />
      <BannerContent>
        <BannerDescription>
          {t("overview.states.staleDataBanner")}
        </BannerDescription>
      </BannerContent>
    </Banner>
  );
};
