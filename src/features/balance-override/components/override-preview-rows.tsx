import type {
  OverrideDeltaPreview,
  SimulatedBalanceResult,
} from "@/features/balance-override/models/override-balance";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { useI18n } from "@/i18n/hooks";
import type { CurrencyCode } from "@/models/currency";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

const FIGURE_VALUE_CLASS = "font-figure text-sm text-foreground tabular-nums";
const MUTED_VALUE_CLASS = "text-sm text-muted-foreground";

const getDeltaValueClass = (delta: number): string => {
  if (delta > 0) return "font-figure text-base text-positive tabular-nums";
  if (delta < 0) return "font-figure text-base text-negative tabular-nums";
  return "font-figure text-base text-foreground tabular-nums";
};

interface OverridePreviewRowProps {
  readonly label: string;
  readonly value: string;
  readonly labelClassName?: string;
  readonly valueClassName: string;
  readonly separated?: boolean;
}

const OverridePreviewRow: FC<OverridePreviewRowProps> = ({
  label,
  value,
  labelClassName,
  valueClassName,
  separated = false,
}) => (
  <View
    className={cn(
      "flex-row flex-wrap items-center justify-between gap-2",
      separated && "border-t border-border/60 pt-2.5",
    )}
  >
    <Text
      className={cn(
        "min-w-0 flex-1 text-sm text-muted-foreground",
        labelClassName,
      )}
    >
      {label}
    </Text>
    <Text className={cn("shrink-0", valueClassName)}>{value}</Text>
  </View>
);

interface OverrideCalculatedRowProps {
  readonly simulatedResult: SimulatedBalanceResult;
  readonly anchorDate: string;
  readonly currency: CurrencyCode;
}

export const OverrideCalculatedRow: FC<OverrideCalculatedRowProps> = ({
  simulatedResult,
  anchorDate,
  currency,
}) => {
  const { t, formatters } = useI18n();
  const isAvailable = simulatedResult.kind !== "unavailable_before_anchor";
  const formattedDate = isValidCalendarDate(anchorDate)
    ? formatters.formatCalendarDate(anchorDate)
    : anchorDate;
  const value = isAvailable
    ? formatters.formatCurrency(simulatedResult.balance, currency)
    : t("portfolio.override.unavailableValue");

  return (
    <OverridePreviewRow
      label={t("portfolio.override.calculatedOn", { date: formattedDate })}
      value={value}
      valueClassName={isAvailable ? FIGURE_VALUE_CLASS : MUTED_VALUE_CLASS}
    />
  );
};

interface OverrideActualRowProps {
  readonly actualBalance: number | null;
  readonly currency: CurrencyCode;
}

export const OverrideActualRow: FC<OverrideActualRowProps> = ({
  actualBalance,
  currency,
}) => {
  const { t, formatters } = useI18n();
  const hasActual = actualBalance !== null;
  const value = hasActual
    ? formatters.formatCurrency(actualBalance, currency)
    : t("portfolio.override.enterBalancePlaceholder");

  return (
    <OverridePreviewRow
      label={t("portfolio.override.actualPreviewLabel")}
      value={value}
      valueClassName={hasActual ? FIGURE_VALUE_CLASS : MUTED_VALUE_CLASS}
    />
  );
};

interface OverrideDifferenceRowProps {
  readonly deltaPreview: OverrideDeltaPreview | null;
  readonly currency: CurrencyCode;
}

export const OverrideDifferenceRow: FC<OverrideDifferenceRowProps> = ({
  deltaPreview,
  currency,
}) => {
  const { t, formatters } = useI18n();
  const value =
    deltaPreview !== null
      ? formatters.formatCurrency(deltaPreview.delta, currency, {
          signed: true,
        })
      : t("portfolio.override.deltaPending");
  const valueClassName =
    deltaPreview !== null
      ? getDeltaValueClass(deltaPreview.delta)
      : "font-figure text-base text-muted-foreground";

  return (
    <OverridePreviewRow
      label={t("portfolio.override.deltaLabel")}
      value={value}
      labelClassName="font-sans-semibold text-foreground"
      valueClassName={valueClassName}
      separated
    />
  );
};
