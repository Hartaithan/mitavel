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
import {
  getInstrumentBadgeLabel,
  getInstrumentDisplayName,
  getInstrumentLifecycleLabel,
  getInstrumentRoutingLabel,
  getInstrumentScheduleSummary,
} from "@/features/portfolio/utils/instrument-labels";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useFormatters, useT } from "@/i18n/hooks";
import type { LocaleFormatters } from "@/i18n/models/format";
import type { Translator } from "@/i18n/models/translation";
import type { CurrencyCode } from "@/models/currency";
import type { InstrumentDraftStatus } from "@/store/models/portfolio";
import { Card } from "@/ui/card";
import { cn } from "@/utils/styles";
import { CalendarClock, Landmark, PiggyBank } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

interface CardFormatContext {
  readonly displayCurrency: CurrencyCode;
  readonly t: Translator;
  readonly formatCurrency: LocaleFormatters["formatCurrency"];
  readonly formatNumber: LocaleFormatters["formatNumber"];
}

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

const formatRateLabel = (
  annualRate: number,
  ctx: CardFormatContext,
): string => {
  const formattedRate = ctx.formatNumber(annualRate * 100, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
  return `${formattedRate}% ${ctx.t("portfolio.summary.ratePerAnnumUnit")}`;
};

// format display-currency equivalent and multiplier from the same snapshot
const formatFxEquivalentText = (
  instrument: ProjectionInstrument,
  row: PortfolioInstrumentRow,
  ctx: CardFormatContext,
): string | undefined => {
  if (instrument.currency === ctx.displayCurrency) return undefined;
  return ctx.t("portfolio.card.fxEquivalent", {
    amount: ctx.formatCurrency(row.openingBalanceDisplay, ctx.displayCurrency, {
      maximumFractionDigits: 0,
    }),
    rate: ctx.formatNumber(row.toDisplayMultiplier, {
      maximumFractionDigits: 4,
    }),
  });
};

// show projected monthly yield only for active instruments
const formatMonthlyYieldText = (
  row: PortfolioInstrumentRow,
  ctx: CardFormatContext,
): string | undefined => {
  if (row.status !== "active") return undefined;
  return ctx.t("portfolio.card.monthlyYield", {
    amount: ctx.formatCurrency(row.monthlyYieldDisplay, ctx.displayCurrency, {
      maximumFractionDigits: 0,
      signed: true,
    }),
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
  const t = useT();
  const { formatCurrency, formatNumber, formatCalendarDate } = useFormatters();
  const { isMobile } = useViewportLayout();

  const formatCtx: CardFormatContext = {
    displayCurrency,
    t,
    formatCurrency,
    formatNumber,
  };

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
          displayName={getInstrumentDisplayName(instrument, t)}
          badgeLabel={getInstrumentBadgeLabel(instrument, row.status, t)}
          badgeVariant={getBadgeVariant(instrument, row.status)}
          iconConfig={getIdentityIconConfig(instrument, row.status)}
          rateLabel={formatRateLabel(instrument.annualRate, formatCtx)}
          lifecycleLabel={getInstrumentLifecycleLabel(
            instrument,
            row.status,
            t,
            formatCalendarDate,
          )}
        />
        <CardFinancialSection
          isMobile={isMobile}
          row={row}
          nativeBalanceText={formatCurrency(
            row.openingBalanceNative,
            instrument.currency,
          )}
          fxEquivalentText={formatFxEquivalentText(instrument, row, formatCtx)}
          monthlyYieldText={formatMonthlyYieldText(row, formatCtx)}
        />
      </View>

      <CardFooterSection
        isMobile={isMobile}
        instrument={instrument}
        canOverride={row.status === "active"}
        routingLabel={getInstrumentRoutingLabel(instrument, instrumentsById, t)}
        scheduleSummary={getInstrumentScheduleSummary(instrument, t)}
        anchorLabel={t("portfolio.card.balanceAnchor", {
          date: formatCalendarDate(instrument.balanceAnchorDate),
        })}
        onOverride={onOverride}
        onEdit={onEdit}
      />
    </Card>
  );
};
