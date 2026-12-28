import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { AllocationBlock } from "@/features/portfolio/components/portfolio-allocation";
import { SummaryCopperGlow } from "@/features/portfolio/components/summary-copper-glow";
import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import {
  formatActiveInstrumentsSubtitle,
  formatIdleCapitalStatus,
  formatPerCurrencyRatesSubtitle,
} from "@/features/portfolio/utils/portfolio-summary";
import { useI18n } from "@/i18n/hooks";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

interface ActiveCapitalBlockProps {
  readonly summary: PortfolioSummaryReadModel;
  readonly counts: PortfolioLifecycleCounts;
}

const ActiveCapitalBlock: FC<ActiveCapitalBlockProps> = ({
  summary,
  counts,
}) => {
  const i18n = useI18n();
  const { t, formatters } = i18n;

  const totalCapitalAmount = formatters.formatNumber(
    summary.totalActiveCapital,
    { maximumFractionDigits: 0 },
  );
  const runRateAmount = formatters.formatCurrency(
    summary.monthlyPassiveIncome,
    summary.displayCurrency,
    { maximumFractionDigits: 0, signed: true },
  );
  const countsLabel = formatActiveInstrumentsSubtitle(i18n, counts);

  return (
    <View className="min-w-0 sm:flex-1 xl:flex-6">
      <Text className="text-sm text-foreground-secondary">
        {t("portfolio.summary.activeCapital")}
      </Text>
      <Text className="my-2 font-figure text-4xl leading-[1.1] tracking-[-0.035em] text-foreground tabular-nums sm:text-[42px] xl:text-5xl">
        {totalCapitalAmount}{" "}
        <Text className="font-figure text-xl tracking-tight text-hero-decimal sm:text-2xl xl:text-[26px]">
          {summary.displayCurrency}
        </Text>
      </Text>
      <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
        <Text className="font-figure text-sm text-positive tabular-nums">
          {t("portfolio.summary.monthlyRunRate", { amount: runRateAmount })}
        </Text>
        <Text className="text-xs text-foreground-secondary tabular-nums">
          {countsLabel}
        </Text>
      </View>
    </View>
  );
};

interface YieldAndIdleBlockProps {
  readonly summary: PortfolioSummaryReadModel;
}

const YieldAndIdleBlock: FC<YieldAndIdleBlockProps> = ({ summary }) => {
  const i18n = useI18n();
  const { t, formatters } = i18n;

  const formattedWeightedRate = formatters.formatNumber(
    summary.weightedNominalRate * 100,
    { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  );
  const perCurrencySubtitle = formatPerCurrencyRatesSubtitle(
    i18n,
    summary.perCurrencyRates,
  );
  const hasIdleCapital = summary.idleCapital > 0;
  const formattedIdleCapital = formatters.formatCurrency(
    summary.idleCapital,
    summary.displayCurrency,
    { maximumFractionDigits: 0 },
  );
  const idleStatus = formatIdleCapitalStatus(i18n, summary);

  return (
    <View className="flex-row gap-4 xl:flex-8">
      <View className="min-w-0 flex-1 gap-2">
        <Text className="text-[13px] text-foreground-secondary">
          {t("portfolio.summary.weightedNominalYield")}
        </Text>
        <View className="flex-row flex-wrap items-baseline gap-1">
          <Text className="font-figure text-2xl text-foreground tabular-nums">
            {`${formattedWeightedRate}%`}
          </Text>
          <Text className="font-figure text-sm text-foreground-secondary">
            {t("portfolio.summary.ratePerAnnumUnit")}
          </Text>
        </View>
        <Text className="text-xs text-foreground-secondary tabular-nums">
          {perCurrencySubtitle}
        </Text>
      </View>

      <View className="min-w-0 flex-1 gap-2 border-l border-glass-border pl-4 sm:pl-7">
        <Text className="text-[13px] text-foreground-secondary">
          {`${t("portfolio.summary.idleCapital")} (${t("portfolio.summary.zeroYieldLabel")})`}
        </Text>
        <Text
          className={cn(
            "font-figure text-2xl tabular-nums",
            hasIdleCapital ? "text-warning" : "text-foreground",
          )}
        >
          {formattedIdleCapital}
        </Text>
        <Text className="text-xs text-foreground-secondary">{idleStatus}</Text>
      </View>
    </View>
  );
};

interface PortfolioSummaryStripProps {
  readonly summary: PortfolioSummaryReadModel;
  readonly counts: PortfolioLifecycleCounts;
}

export const PortfolioSummaryStrip: FC<PortfolioSummaryStripProps> = ({
  summary,
  counts,
}) => {
  const { t } = useI18n();
  const showAllocation =
    summary.totalActiveCapital > 0 && summary.perCurrencyRates.length > 0;

  return (
    <View
      testID="portfolio-summary-strip"
      accessibilityLabel={t("portfolio.summary.regionLabel")}
      className="relative -mx-4 px-4 pb-3 sm:-mx-7 sm:px-7 lg:-mx-8 lg:px-8 xl:-mx-10 xl:px-10"
    >
      <SummaryCopperGlow />
      <View className="flex-col gap-6 xl:flex-row xl:items-center">
        <View className="flex-col gap-6 sm:flex-row sm:items-center xl:flex-11">
          <ActiveCapitalBlock summary={summary} counts={counts} />
          {showAllocation && (
            <AllocationBlock rates={summary.perCurrencyRates} />
          )}
        </View>
        <YieldAndIdleBlock summary={summary} />
      </View>
    </View>
  );
};
