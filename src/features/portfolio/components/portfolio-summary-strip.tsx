import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useFormatters, useT } from "@/i18n/hooks";
import type { LocaleFormatters } from "@/i18n/models/format";
import type { Translator } from "@/i18n/models/translation";
import { Badge } from "@/ui/badge";
import { Card } from "@/ui/card";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

const CARD_BASE_CLASS =
  "gap-0 rounded-card border-border-subtle bg-card p-4 shadow-none sm:p-5 justify-between";

const formatActiveInstrumentsSubtitle = (
  counts: PortfolioLifecycleCounts,
  t: Translator,
): string => {
  if (counts.active === 0 && counts.planned === 0) {
    return t("portfolio.summary.noActiveInstruments");
  }
  const activeLabel = t("portfolio.summary.activeInstruments", {
    count: counts.active,
  });
  if (counts.planned > 0) {
    const plannedLabel = t("portfolio.summary.plannedInstruments", {
      count: counts.planned,
    });
    return `${activeLabel} · ${plannedLabel}`;
  }
  return activeLabel;
};

const formatPerCurrencyRatesSubtitle = (
  rates: PortfolioSummaryReadModel["perCurrencyRates"],
  t: Translator,
  formatNumber: LocaleFormatters["formatNumber"],
): string => {
  if (rates.length === 0) return t("portfolio.summary.noActiveInstruments");
  return rates
    .map((item) =>
      t("portfolio.summary.perCurrencyRate", {
        currency: item.currency,
        rate: formatNumber(item.weightedRate * 100, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }),
      }),
    )
    .join(" · ");
};

interface SummaryCardProps {
  readonly summary: PortfolioSummaryReadModel;
  readonly className?: string;
}

interface ActiveCapitalCardProps extends SummaryCardProps {
  readonly counts: PortfolioLifecycleCounts;
}

const ActiveCapitalCard: FC<ActiveCapitalCardProps> = ({
  summary,
  counts,
  className,
}) => {
  const t = useT();
  const { formatCurrency } = useFormatters();

  const runRateAmount = formatCurrency(
    summary.monthlyPassiveIncome,
    summary.displayCurrency,
    { maximumFractionDigits: 0, signed: true },
  );
  const totalCapital = formatCurrency(
    summary.totalActiveCapital,
    summary.displayCurrency,
    { maximumFractionDigits: 0 },
  );
  const subtitle = formatActiveInstrumentsSubtitle(counts, t);

  return (
    <Card className={cn(CARD_BASE_CLASS, className)}>
      <View className="flex-row items-center justify-between gap-2">
        <Text className="font-sans-medium text-xs text-muted-foreground">
          {t("portfolio.summary.activeCapital")}
        </Text>
        <Badge variant="positive" className="px-2.5 py-0.5">
          <Text className="font-sans-semibold text-[11px] tabular-nums">
            {t("portfolio.summary.monthlyRunRate", { amount: runRateAmount })}
          </Text>
        </Badge>
      </View>
      <Text className="mt-2 font-sans-bold text-2xl tracking-tight text-foreground tabular-nums">
        {totalCapital}
      </Text>
      <Text className="mt-1.5 text-[11px] text-muted-foreground tabular-nums">
        {subtitle}
      </Text>
    </Card>
  );
};

const WeightedYieldCard: FC<SummaryCardProps> = ({ summary, className }) => {
  const t = useT();
  const { formatNumber } = useFormatters();

  const formattedWeightedRate = formatNumber(
    summary.weightedNominalRate * 100,
    { minimumFractionDigits: 2, maximumFractionDigits: 2 },
  );
  const perCurrencySubtitle = formatPerCurrencyRatesSubtitle(
    summary.perCurrencyRates,
    t,
    formatNumber,
  );

  return (
    <Card className={cn(CARD_BASE_CLASS, className)}>
      <Text className="font-sans-medium text-xs text-muted-foreground">
        {t("portfolio.summary.weightedNominalYield")}
      </Text>
      <View className="mt-2 flex-row items-baseline">
        <Text className="font-sans-bold text-xl tracking-tight text-foreground tabular-nums sm:text-2xl">
          {formattedWeightedRate}%
        </Text>
        <Text className="ml-1 font-sans-medium text-xs text-muted-foreground">
          {t("portfolio.summary.ratePerAnnumUnit")}
        </Text>
      </View>
      <Text
        numberOfLines={1}
        className="mt-1.5 text-[11px] text-muted-foreground tabular-nums"
      >
        {perCurrencySubtitle}
      </Text>
    </Card>
  );
};

const IdleCapitalCard: FC<SummaryCardProps> = ({ summary, className }) => {
  const t = useT();
  const { formatCurrency } = useFormatters();

  const hasIdleCapital = summary.idleCapital > 0;
  const formattedIdleCapital = formatCurrency(
    summary.idleCapital,
    summary.displayCurrency,
    { maximumFractionDigits: 0 },
  );
  const subtitle = hasIdleCapital
    ? t("portfolio.summary.idleUnallocated")
    : t("portfolio.summary.idleAllocated");

  return (
    <Card className={cn(CARD_BASE_CLASS, className)}>
      <Text
        numberOfLines={1}
        className="font-sans-medium text-xs text-muted-foreground"
      >
        {`${t("portfolio.summary.idleCapital")} (${t("portfolio.summary.zeroYieldLabel")})`}
      </Text>
      <Text
        className={cn(
          "mt-2 font-sans-bold text-xl tracking-tight tabular-nums sm:text-2xl",
          hasIdleCapital ? "text-warning" : "text-foreground",
        )}
      >
        {formattedIdleCapital}
      </Text>
      <Text
        numberOfLines={1}
        className="mt-1.5 text-[11px] text-muted-foreground"
      >
        {subtitle}
      </Text>
    </Card>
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
  const { isDesktop } = useViewportLayout();

  if (isDesktop) {
    return (
      <View className="flex-row gap-4">
        <ActiveCapitalCard
          summary={summary}
          counts={counts}
          className="min-w-0 flex-5"
        />
        <WeightedYieldCard summary={summary} className="min-w-0 flex-4" />
        <IdleCapitalCard summary={summary} className="min-w-0 flex-3" />
      </View>
    );
  }

  return (
    <View className="flex-col gap-3">
      <ActiveCapitalCard summary={summary} counts={counts} />
      <View className="flex-row gap-3">
        <WeightedYieldCard summary={summary} className="min-w-0 flex-1" />
        <IdleCapitalCard summary={summary} className="min-w-0 flex-1" />
      </View>
    </View>
  );
};
