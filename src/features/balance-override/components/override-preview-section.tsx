import {
  OverrideActualRow,
  OverrideCalculatedRow,
  OverrideDifferenceRow,
} from "@/features/balance-override/components/override-preview-rows";
import type {
  OverrideDeltaPreview,
  SimulatedBalanceResult,
} from "@/features/balance-override/models/override-balance";
import { resolveOverrideDeltaPreview } from "@/features/balance-override/utils/override-balance";
import { parseDecimalInput } from "@/features/form/utils/decimal-input";
import { formatInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useI18n } from "@/i18n/hooks";
import type { I18n } from "@/i18n/models/i18n";
import type { CurrencyCode } from "@/models/currency";
import {
  Banner,
  BannerContent,
  BannerDescription,
  BannerIcon,
} from "@/ui/banner";
import { normalizeZero } from "@/utils/number";
import type { FC } from "react";
import { View } from "react-native";

const formatExcludedSourcesList = (
  i18n: I18n,
  excludedSources: readonly ProjectionInstrument[],
): string => {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const source of excludedSources) {
    const label = formatInstrumentDisplayName(i18n, source);
    if (seen.has(label)) continue;
    seen.add(label);
    labels.push(label);
  }
  return labels.join(", ");
};

const resolveWarningText = (
  i18n: I18n,
  simulatedResult: SimulatedBalanceResult,
  currentBalanceAnchorDate: CalendarDate,
): string | undefined => {
  const { t, formatters } = i18n;
  if (simulatedResult.kind === "unavailable_before_anchor") {
    return t("portfolio.override.preAnchorNotice", {
      date: formatters.formatCalendarDate(currentBalanceAnchorDate),
    });
  }
  if (simulatedResult.kind === "approximate") {
    return t("portfolio.override.approximateWarning", {
      sources: formatExcludedSourcesList(i18n, simulatedResult.excludedSources),
    });
  }
  return undefined;
};

const resolveActualBalance = (
  simulatedResult: SimulatedBalanceResult,
  deltaPreview: OverrideDeltaPreview | null,
  actualBalanceInput: string,
): number | null => {
  if (simulatedResult.kind !== "unavailable_before_anchor") {
    return deltaPreview?.actualBalance ?? null;
  }
  const parsed = parseDecimalInput(actualBalanceInput);
  if (!parsed.ok || parsed.value < 0) return null;
  return normalizeZero(parsed.value);
};

interface OverrideWarningBannerProps {
  readonly simulatedResult: SimulatedBalanceResult;
  readonly currentBalanceAnchorDate: CalendarDate;
}

const OverrideWarningBanner: FC<OverrideWarningBannerProps> = ({
  simulatedResult,
  currentBalanceAnchorDate,
}) => {
  const i18n = useI18n();
  const warningText = resolveWarningText(
    i18n,
    simulatedResult,
    currentBalanceAnchorDate,
  );

  if (warningText === undefined) return null;

  return (
    <Banner variant="warning">
      <BannerIcon />
      <BannerContent>
        <BannerDescription className="text-foreground-secondary">
          {warningText}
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
  const isAvailable = simulatedResult.kind !== "unavailable_before_anchor";
  const deltaPreview = resolveOverrideDeltaPreview(
    simulatedResult,
    actualBalanceInput,
  );
  const actualBalance = resolveActualBalance(
    simulatedResult,
    deltaPreview,
    actualBalanceInput,
  );

  return (
    <View className="gap-3">
      <OverrideWarningBanner
        simulatedResult={simulatedResult}
        currentBalanceAnchorDate={currentBalanceAnchorDate}
      />

      <View className="gap-3 border-b border-border-subtle pb-4">
        <OverrideCalculatedRow
          simulatedResult={simulatedResult}
          anchorDate={anchorDate}
          currency={currency}
        />
        <OverrideActualRow actualBalance={actualBalance} currency={currency} />
        {isAvailable && (
          <OverrideDifferenceRow
            deltaPreview={deltaPreview}
            currency={currency}
          />
        )}
      </View>
    </View>
  );
};
