import type { ReadModelLifecycleStatus } from "@/database/models/read-model-types";
import type { PortfolioInstrumentRow } from "@/database/models/repository";
import {
  CardFinancialSection,
  CardFooterSection,
  CardIdentitySection,
} from "@/features/portfolio/components/instrument-card-sections";
import type {
  CardBadgeVariant,
  IdentityIconConfig,
} from "@/features/portfolio/models/portfolio";
import { createInstrumentLabels } from "@/features/portfolio/utils/instrument-labels";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useI18n, useLocalized } from "@/i18n/hooks";
import type { CurrencyCode } from "@/models/currency";
import type { InstrumentDraftStatus } from "@/store/models/portfolio";
import { Card } from "@/ui/card";
import { cn } from "@/utils/styles";
import { CalendarClock, Landmark, PiggyBank } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

const getBadgeVariant = (
  instrument: ProjectionInstrument,
  lifecycle: ReadModelLifecycleStatus,
): CardBadgeVariant => {
  if (lifecycle === "planned") return "primary";
  if (lifecycle === "matured") return "warning";
  return instrument.kind === "savings_account" ? "positive" : "secondary";
};

const getIdentityIconConfig = (
  instrument: ProjectionInstrument,
  lifecycle: ReadModelLifecycleStatus,
): IdentityIconConfig => {
  if (lifecycle === "planned") {
    return {
      icon: CalendarClock,
      containerClassName: "border-primary/40 bg-primary/15",
      iconClassName: "text-ring",
    };
  }
  return {
    icon: instrument.kind === "savings_account" ? PiggyBank : Landmark,
    containerClassName: "border-border bg-secondary",
    iconClassName: "text-foreground-secondary",
  };
};

const useRateLabel = (annualRate: number): string => {
  const { t, formatters } = useI18n();
  const formattedRate = formatters.formatNumber(annualRate * 100, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
  return `${formattedRate}% ${t("portfolio.summary.ratePerAnnumUnit")}`;
};

// format display-currency equivalent and multiplier from the same snapshot
const useFxEquivalentText = (
  instrument: ProjectionInstrument,
  row: PortfolioInstrumentRow,
  displayCurrency: CurrencyCode,
): string | undefined => {
  const { t, formatters } = useI18n();
  if (instrument.currency === displayCurrency) return undefined;
  return t("portfolio.card.fxEquivalent", {
    amount: formatters.formatCurrency(
      row.openingBalanceDisplay,
      displayCurrency,
      { maximumFractionDigits: 0 },
    ),
    rate: formatters.formatNumber(row.toDisplayMultiplier, {
      maximumFractionDigits: 4,
    }),
  });
};

// show projected monthly yield only for active instruments
const useMonthlyYieldText = (
  row: PortfolioInstrumentRow,
  displayCurrency: CurrencyCode,
): string | undefined => {
  const { t, formatters } = useI18n();
  if (row.status !== "active") return undefined;
  return t("portfolio.card.monthlyYield", {
    amount: formatters.formatCurrency(
      row.monthlyYieldDisplay,
      displayCurrency,
      { maximumFractionDigits: 0, signed: true },
    ),
  });
};

interface InstrumentCardProps {
  readonly instrument: ProjectionInstrument;
  readonly row: PortfolioInstrumentRow;
  readonly displayCurrency: CurrencyCode;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly draftStatus?: InstrumentDraftStatus;
  readonly onEdit: (instrument: ProjectionInstrument) => void;
  readonly onOverride: (instrument: ProjectionInstrument) => void;
}

export const InstrumentCard: FC<InstrumentCardProps> = ({
  instrument,
  row,
  displayCurrency,
  instrumentsById,
  draftStatus,
  onEdit,
  onOverride,
}) => {
  const { t, formatters } = useI18n();
  const labels = useLocalized(createInstrumentLabels);
  const { isMobile } = useViewportLayout();
  const rateLabel = useRateLabel(instrument.annualRate);
  const fxEquivalentText = useFxEquivalentText(
    instrument,
    row,
    displayCurrency,
  );
  const monthlyYieldText = useMonthlyYieldText(row, displayCurrency);

  return (
    <Card
      className={cn(
        "gap-0 rounded-card border-border-subtle bg-card p-4 shadow-none sm:p-5",
        // highlight instruments with unsaved draft changes
        draftStatus !== undefined &&
          draftStatus !== "unchanged" &&
          "border-warning/45 bg-warning-muted/15",
      )}
    >
      <View
        className={
          isMobile
            ? "flex-col gap-3.5"
            : "flex-row items-center justify-between gap-4"
        }
      >
        <CardIdentitySection
          isMobile={isMobile}
          displayName={labels.displayName(instrument)}
          badgeLabel={labels.badgeLabel(instrument, row.status)}
          badgeVariant={getBadgeVariant(instrument, row.status)}
          iconConfig={getIdentityIconConfig(instrument, row.status)}
          rateLabel={rateLabel}
          lifecycleLabel={labels.lifecycleLabel(instrument, row.status)}
        />
        <CardFinancialSection
          isMobile={isMobile}
          row={row}
          nativeBalanceText={formatters.formatCurrency(
            row.openingBalanceNative,
            instrument.currency,
          )}
          fxEquivalentText={fxEquivalentText}
          monthlyYieldText={monthlyYieldText}
        />
      </View>

      <CardFooterSection
        isMobile={isMobile}
        instrument={instrument}
        canOverride={row.status === "active"}
        routingLabel={labels.routingLabel(instrument, instrumentsById)}
        scheduleSummary={labels.scheduleSummary(instrument)}
        anchorLabel={t("portfolio.card.balanceAnchor", {
          date: formatters.formatCalendarDate(instrument.balanceAnchorDate),
        })}
        onOverride={onOverride}
        onEdit={onEdit}
      />
    </Card>
  );
};
