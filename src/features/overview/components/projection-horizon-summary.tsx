import type { ProjectionHorizonSummaryData } from "@/features/overview/models/overview";
import {
  formatCompactChartAmount,
  formatHorizonLabel,
  formatMonthKeyLabel,
} from "@/features/overview/utils/overview-format";
import { useI18n } from "@/i18n/hooks";
import type { CurrencyCode } from "@/models/currency";
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerIcon,
} from "@/ui/banner";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

const resolveEarnedToneClass = (amount: number): string => {
  if (amount > 0) return "text-positive";
  if (amount < 0) return "text-negative";
  return "text-foreground-secondary";
};

interface ProjectionHorizonSummaryProps {
  readonly summary: ProjectionHorizonSummaryData;
  readonly displayCurrency: CurrencyCode;
}

export const ProjectionHorizonSummary: FC<ProjectionHorizonSummaryProps> = ({
  summary,
  displayCurrency,
}) => {
  const i18n = useI18n();
  const { t, formatters } = i18n;

  const endDateLabel = formatMonthKeyLabel(i18n, summary.endMonthKey);
  const endingCapitalText = formatters.formatCurrency(
    summary.endingCapitalDisplay,
    displayCurrency,
    { maximumFractionDigits: 0 },
  );
  const displayedEarned =
    Math.abs(summary.earnedInterestDisplay) < 0.5
      ? 0
      : summary.earnedInterestDisplay;
  const earnedCompactText = formatCompactChartAmount(
    i18n,
    displayedEarned,
    1,
    true,
  );
  const earnedToneClass = resolveEarnedToneClass(displayedEarned);
  const investedCapitalText = formatters.formatCurrency(
    summary.investedCapitalDisplay,
    displayCurrency,
    { maximumFractionDigits: 0 },
  );
  const openingCompactText = formatCompactChartAmount(
    i18n,
    summary.openingCapitalDisplay,
    1,
    false,
  );
  const netCompactText = formatCompactChartAmount(
    i18n,
    summary.netContributionsDisplay,
    1,
    true,
  );
  const horizonLabel = formatHorizonLabel(i18n, summary.horizonMonths);
  const earnedFullText = formatters.formatCurrency(
    displayedEarned,
    displayCurrency,
    { maximumFractionDigits: 0, signed: true },
  );
  const earnedPctText =
    summary.earnedPctOnInvested !== null
      ? formatters.formatPercent(summary.earnedPctOnInvested, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
          signed: true,
        })
      : null;
  const idleAmountText = summary.hasIdleCapitalWarning
    ? formatters.formatCurrency(
        summary.endingIdleCapitalDisplay,
        displayCurrency,
        { maximumFractionDigits: 0 },
      )
    : null;

  return (
    <View className="mt-5 border-t border-border-subtle pt-5">
      <Text
        testID="horizon-summary-headline"
        className="text-[13px] text-foreground-secondary"
      >
        {t("overview.summary.byEndDate", { date: endDateLabel })}{" "}
        <Text className="font-figure text-[15px] text-foreground tabular-nums">
          {endingCapitalText}
        </Text>{" "}
        <Text
          testID="horizon-summary-headline-earned"
          className={cn(
            "font-sans-medium text-[13px] tabular-nums",
            earnedToneClass,
          )}
        >
          {t("overview.summary.earnedInline", { amount: earnedCompactText })}
        </Text>
      </Text>

      <View className="mt-4 flex-row">
        <View className="min-w-0 flex-1 border-r border-border pr-3.5">
          <Text className="text-xs text-muted-foreground">
            {t("overview.summary.investedCapital")}
          </Text>
          <Text
            testID="horizon-summary-invested"
            className="my-1 font-figure text-base text-foreground tabular-nums"
          >
            {investedCapitalText}
          </Text>
          <Text
            testID="horizon-summary-opening-net"
            className="mt-0.5 text-xs text-subtle-foreground tabular-nums"
          >
            {t("overview.summary.openingAndNet", {
              opening: openingCompactText,
              net: netCompactText,
            })}
          </Text>
        </View>

        <View className="min-w-0 flex-1 pl-3.5">
          <Text className="text-xs text-muted-foreground">
            {t("overview.summary.earnedInterest", { horizon: horizonLabel })}
          </Text>
          <Text
            testID="horizon-summary-earned"
            className={cn(
              "my-1 font-figure text-base tabular-nums",
              earnedToneClass,
            )}
          >
            {earnedFullText}
          </Text>
          {earnedPctText !== null && (
            <Text
              testID="horizon-summary-earned-pct"
              className="mt-0.5 text-xs text-subtle-foreground tabular-nums"
            >
              {t("overview.summary.earnedPctOnInvested", {
                pct: earnedPctText,
              })}
            </Text>
          )}
        </View>
      </View>

      {idleAmountText !== null && (
        <Banner
          testID="horizon-summary-idle-warning"
          variant="warning"
          className="mt-3"
        >
          <BannerIcon />
          <BannerContent>
            <BannerDescription className="tabular-nums">
              {t("overview.summary.idleWarning", {
                amount: idleAmountText,
                date: endDateLabel,
              })}
            </BannerDescription>
          </BannerContent>
        </Banner>
      )}
    </View>
  );
};
