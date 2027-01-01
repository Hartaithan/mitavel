import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { formatPerCurrencyRatesInline } from "@/features/overview/utils/overview-format";
import {
  computeOverviewEffectiveYield,
  hasActivePortfolioCapital,
} from "@/features/overview/utils/projection-series";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useI18n } from "@/i18n/hooks";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { Info } from "lucide-react-native";
import type { FC, PropsWithChildren } from "react";
import { Pressable, View } from "react-native";

interface YieldTriggerButtonProps extends PropsWithChildren {
  readonly onPress: () => void;
  readonly label: string;
  readonly className?: string;
}

const YieldTriggerButton: FC<YieldTriggerButtonProps> = ({
  onPress,
  label,
  className,
  children,
}) => (
  <Pressable
    testID="effective-yield-trigger"
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    className={cn(
      "rounded-md active:opacity-75 web:cursor-pointer web:transition-colors web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring web:motion-reduce:transition-none",
      className,
    )}
  >
    {children}
  </Pressable>
);

interface OverviewEffectiveYieldLineProps {
  readonly summary: PortfolioSummaryReadModel;
  readonly onOpenSheet: () => void;
}

export const OverviewEffectiveYieldLine: FC<
  OverviewEffectiveYieldLineProps
> = ({ summary, onOpenSheet }) => {
  const i18n = useI18n();
  const { t, formatters } = i18n;
  const { isDesktop } = useViewportLayout();

  const effectiveYield = computeOverviewEffectiveYield(summary);
  const nominalRateText = formatters.formatNumber(
    effectiveYield.nominalAnnualRate * 100,
    {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
  );
  const nominalLabel = t("overview.yield.nominalInline", {
    rate: nominalRateText,
  });
  const hasActiveCapital = hasActivePortfolioCapital(summary);
  const currencyRatesText = hasActiveCapital
    ? formatPerCurrencyRatesInline(i18n, summary.perCurrencyRates)
    : "";
  const hasCurrencyRates = currencyRatesText.length > 0;
  const openBreakdownLabel = t("overview.yield.openBreakdownLabel");

  if (!isDesktop) {
    return (
      <YieldTriggerButton
        onPress={onOpenSheet}
        label={openBreakdownLabel}
        className="min-h-11 flex-row flex-wrap items-center gap-1.5 py-1"
      >
        <Text className="font-figure text-[13px] text-foreground tabular-nums">
          {nominalLabel}
        </Text>
        {hasCurrencyRates && (
          <Text className="text-xs text-muted-foreground tabular-nums">
            {`(${currencyRatesText})`}
          </Text>
        )}
        <Icon
          as={Info}
          aria-hidden={true}
          className="size-3.5 shrink-0 text-muted-foreground"
        />
      </YieldTriggerButton>
    );
  }

  return (
    <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
      <Text className="font-figure text-[13px] text-foreground-secondary tabular-nums">
        {nominalLabel}
      </Text>
      <YieldTriggerButton
        onPress={onOpenSheet}
        label={openBreakdownLabel}
        className="group min-h-8 min-w-8 flex-row items-center justify-center gap-1 px-1"
      >
        {hasCurrencyRates && (
          <Text className="text-[13px] text-foreground-secondary tabular-nums web:group-hover:text-ring">
            {currencyRatesText}
          </Text>
        )}
        <Icon
          as={Info}
          aria-hidden={true}
          className="size-3.5 shrink-0 text-foreground-secondary web:group-hover:text-ring"
        />
      </YieldTriggerButton>
    </View>
  );
};
