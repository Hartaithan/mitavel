import type {
  OverrideDeltaPreview,
  SimulatedBalanceResult,
} from "@/features/balance-override/models/override-balance";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { useI18n } from "@/i18n/hooks";
import type { CurrencyCode } from "@/models/currency";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { cva, type VariantProps } from "class-variance-authority";
import type { FC } from "react";
import { View } from "react-native";

const previewValueVariants = cva("shrink-0", {
  variants: {
    size: {
      sm: "text-sm",
      md: "text-base",
    },
    tone: {
      default: "font-figure text-foreground tabular-nums",
      muted: "text-muted-foreground",
      positive: "font-figure text-positive tabular-nums",
      negative: "font-figure text-negative tabular-nums",
    },
  },
  defaultVariants: {
    size: "sm",
    tone: "default",
  },
});

type PreviewValueSize = NonNullable<
  VariantProps<typeof previewValueVariants>["size"]
>;

type PreviewValueTone = NonNullable<
  VariantProps<typeof previewValueVariants>["tone"]
>;

const resolveDeltaValueTone = (delta: number): PreviewValueTone => {
  if (delta > 0) return "positive";
  if (delta < 0) return "negative";
  return "default";
};

interface OverridePreviewRowProps {
  readonly label: string;
  readonly value: string;
  readonly labelClassName?: string;
  readonly valueSize?: PreviewValueSize;
  readonly valueTone: PreviewValueTone;
  readonly separated?: boolean;
}

const OverridePreviewRow: FC<OverridePreviewRowProps> = ({
  label,
  value,
  labelClassName,
  valueSize = "sm",
  valueTone,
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
    <Text
      className={previewValueVariants({ size: valueSize, tone: valueTone })}
    >
      {value}
    </Text>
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
      valueTone={isAvailable ? "default" : "muted"}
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
      valueTone={hasActual ? "default" : "muted"}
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
  const valueTone: PreviewValueTone =
    deltaPreview !== null ? resolveDeltaValueTone(deltaPreview.delta) : "muted";

  return (
    <OverridePreviewRow
      label={t("portfolio.override.deltaLabel")}
      value={value}
      labelClassName="font-sans-semibold text-foreground"
      valueSize="md"
      valueTone={valueTone}
      separated
    />
  );
};
