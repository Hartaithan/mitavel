import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { getPortfolioTotalCapital } from "@/features/overview/utils/projection-series";
import { useI18n } from "@/i18n/hooks";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { ArrowDownRight, ArrowUpRight } from "lucide-react-native";
import type { FC, PropsWithChildren } from "react";
import { View } from "react-native";

const resolveMonthlyToneClass = (amount: number): string => {
  if (amount > 0) return "text-positive";
  if (amount < 0) return "text-negative";
  return "text-foreground-secondary";
};

interface OverviewHeroBalanceProps extends PropsWithChildren {
  readonly summary: PortfolioSummaryReadModel;
  readonly instrumentCount: number;
}

export const OverviewHeroBalance: FC<OverviewHeroBalanceProps> = ({
  summary,
  instrumentCount,
  children,
}) => {
  const { t, formatters } = useI18n();
  const totalCapital = getPortfolioTotalCapital(summary);
  const totalParts = formatters.formatCurrencyParts(
    totalCapital,
    summary.displayCurrency,
    {
      currencyDisplay: "code",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    },
  );
  const displayedMonthlyIncome =
    Math.abs(summary.monthlyPassiveIncome) < 0.5
      ? 0
      : summary.monthlyPassiveIncome;
  const monthlyIncome = formatters.formatCurrency(
    displayedMonthlyIncome,
    summary.displayCurrency,
    { maximumFractionDigits: 0, signed: true },
  );
  const monthlyToneClass = resolveMonthlyToneClass(displayedMonthlyIncome);
  const monthlyIcon =
    displayedMonthlyIncome < 0 ? ArrowDownRight : ArrowUpRight;

  return (
    <View className="min-w-0">
      <View className="flex-row flex-wrap items-center gap-3">
        <Text className="text-sm text-foreground-secondary">
          {t("overview.hero.totalPortfolioCurrent")}
        </Text>
        <View className="border-l border-border pl-3">
          <Text className="text-sm text-foreground-secondary tabular-nums">
            {t("counts.instruments", { count: instrumentCount })}
          </Text>
        </View>
      </View>

      <Text
        testID="overview-hero-total"
        className="my-2.5 font-figure text-4xl/[1.05] tracking-[-0.035em] text-foreground tabular-nums sm:text-5xl/[1.05] lg:text-6xl/[1.05]"
      >
        {totalParts.signPart}
        {totalParts.integerPart}
        <Text
          testID="overview-hero-decimal"
          className="font-figure text-[26px] text-hero-decimal sm:text-[34px] lg:text-[42px]"
        >
          {totalParts.decimalPart}
        </Text>{" "}
        <Text
          testID="overview-hero-currency"
          className="font-figure text-base tracking-tight text-foreground-secondary sm:text-xl lg:text-2xl"
        >
          {totalParts.currencyPart}
        </Text>
      </Text>

      <View className="flex-row flex-wrap items-center gap-x-5 gap-y-1">
        <View className="flex-row items-center gap-1">
          <Icon
            testID="overview-hero-monthly-icon"
            as={monthlyIcon}
            aria-hidden={true}
            className={cn("size-4.5 shrink-0", monthlyToneClass)}
          />
          <Text
            testID="overview-hero-monthly-income"
            className={cn(
              "font-figure text-sm tabular-nums sm:text-base",
              monthlyToneClass,
            )}
          >
            {t("overview.hero.monthlyIncomeNow", { amount: monthlyIncome })}
          </Text>
        </View>
        {children}
      </View>
    </View>
  );
};
