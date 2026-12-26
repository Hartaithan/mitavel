import type { SimulatedBalanceResult } from "@/features/balance-override/models/override-balance";
import { resolveOverrideDeltaPreview } from "@/features/balance-override/utils/override-balance";
import { formatInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { useI18n } from "@/i18n/hooks";
import type { CurrencyCode } from "@/models/currency";
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerIcon,
} from "@/ui/banner";
import { InsetWell } from "@/ui/inset-well";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

const getDeltaColorClass = (delta: number): string => {
  if (delta > 0) return "text-positive";
  if (delta < 0) return "text-negative";
  return "text-muted-foreground";
};

interface ApproximateWarningBannerProps {
  readonly excludedSources: readonly ProjectionInstrument[];
}

const ApproximateWarningBanner: FC<ApproximateWarningBannerProps> = ({
  excludedSources,
}) => {
  const i18n = useI18n();

  const sources = Array.from(
    new Set(
      excludedSources.map((source) =>
        formatInstrumentDisplayName(i18n, source),
      ),
    ),
  ).join(", ");

  return (
    <Banner variant="warning">
      <BannerIcon />
      <BannerContent>
        <BannerDescription className="text-foreground-secondary">
          {i18n.t("portfolio.override.approximateWarning", { sources })}
        </BannerDescription>
      </BannerContent>
    </Banner>
  );
};

interface OverridePreviewSectionProps {
  readonly simulatedResult: SimulatedBalanceResult;
  readonly anchorDate: string;
  readonly currentBalanceAnchorDate: CalendarDate;
  readonly currency: CurrencyCode;
  readonly actualBalanceInput: string;
}

export const OverridePreviewSection: FC<OverridePreviewSectionProps> = ({
  simulatedResult,
  anchorDate,
  currentBalanceAnchorDate,
  currency,
  actualBalanceInput,
}) => {
  const { t, formatters } = useI18n();

  if (simulatedResult.kind === "unavailable_before_anchor") {
    return (
      <Banner variant="info">
        <BannerIcon />
        <BannerContent>
          <BannerDescription className="text-foreground-secondary">
            {t("portfolio.override.preAnchorNotice", {
              date: formatters.formatCalendarDate(currentBalanceAnchorDate),
            })}
          </BannerDescription>
        </BannerContent>
      </Banner>
    );
  }

  const deltaPreview = resolveOverrideDeltaPreview(
    simulatedResult,
    actualBalanceInput,
  );
  const formattedAnchorDate = isValidCalendarDate(anchorDate)
    ? formatters.formatCalendarDate(anchorDate)
    : anchorDate;

  return (
    <View className="gap-3">
      <InsetWell className="gap-2.5">
        <View className="flex-row items-center justify-between gap-3">
          <Text className="min-w-0 flex-1 text-xs text-muted-foreground">
            {t("portfolio.override.calculatedOn", {
              date: formattedAnchorDate,
            })}
          </Text>
          <Text className="shrink-0 font-sans-semibold text-xs text-foreground-secondary tabular-nums">
            {formatters.formatCurrency(simulatedResult.balance, currency)}
          </Text>
        </View>
        {deltaPreview !== null && (
          <>
            <View className="flex-row items-center justify-between gap-3">
              <Text className="min-w-0 flex-1 text-xs text-muted-foreground">
                {t("portfolio.override.actualPreviewLabel")}
              </Text>
              <Text className="shrink-0 font-sans-bold text-xs text-foreground tabular-nums">
                {formatters.formatCurrency(
                  deltaPreview.actualBalance,
                  currency,
                )}
              </Text>
            </View>
            <View className="flex-row items-center justify-between gap-3 border-t border-border/60 pt-2.5">
              <Text className="min-w-0 flex-1 font-sans-semibold text-xs text-foreground">
                {t("portfolio.override.deltaLabel")}
              </Text>
              <Text
                className={cn(
                  "shrink-0 font-sans-bold text-sm tabular-nums",
                  getDeltaColorClass(deltaPreview.delta),
                )}
              >
                {formatters.formatCurrency(deltaPreview.delta, currency, {
                  signed: true,
                })}
              </Text>
            </View>
          </>
        )}
      </InsetWell>

      {simulatedResult.kind === "approximate" && (
        <ApproximateWarningBanner
          excludedSources={simulatedResult.excludedSources}
        />
      )}
    </View>
  );
};
