import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { EffectiveYieldSheet } from "@/features/overview/components/effective-yield-sheet";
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
import { Pressable, type PressableProps, View } from "react-native";

interface YieldTriggerButtonProps
  extends Omit<PressableProps, "children">, PropsWithChildren {
  readonly label: string;
  readonly className?: string;
}

const YieldTriggerButton: FC<YieldTriggerButtonProps> = ({
  label,
  className,
  children,
  ...pressableProps
}) => (
  <Pressable
    testID="effective-yield-trigger"
    accessibilityRole="button"
    accessibilityLabel={label}
    {...pressableProps}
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
}

export const OverviewEffectiveYieldLine: FC<
  OverviewEffectiveYieldLineProps
> = ({ summary }) => {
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
      <EffectiveYieldSheet summary={summary}>
        <YieldTriggerButton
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
      </EffectiveYieldSheet>
    );
  }

  return (
    <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
      <Text className="font-figure text-[13px] text-foreground-secondary tabular-nums">
        {nominalLabel}
      </Text>
      <EffectiveYieldSheet summary={summary}>
        <YieldTriggerButton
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
      </EffectiveYieldSheet>
    </View>
  );
};
