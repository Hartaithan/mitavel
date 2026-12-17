import {
  type CardBadgeVariant,
  CardFinancialSection,
  CardFooterSection,
  CardIdentitySection,
  type IdentityIconConfig,
} from "@/features/portfolio/components/instrument-card-sections";
import type {
  InstrumentLifecycleStatus,
  InstrumentMetricSummary,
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
import { useDisplayCurrency, useFxRates } from "@/hooks/use-currency";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import type { LocaleFormatters } from "@/i18n/format";
import { useFormatters, useT } from "@/i18n/hooks";
import type { Translator } from "@/i18n/types";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import { Card } from "@/ui/card";
import { getFxRate } from "@/utils/fx-rates";
import { cn } from "@/utils/styles";
import { CalendarClock, Landmark, PiggyBank } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

export type InstrumentDraftStatus = "new" | "edited";

interface CardFormatContext {
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
  readonly t: Translator;
  readonly formatCurrency: LocaleFormatters["formatCurrency"];
  readonly formatNumber: LocaleFormatters["formatNumber"];
}

const getBadgeVariant = (
  instrument: ProjectionInstrument,
  lifecycle: InstrumentLifecycleStatus,
): CardBadgeVariant => {
  if (lifecycle === "planned") return "primary";
  if (lifecycle === "matured") return "warning";
  return instrument.kind === "savings_account" ? "positive" : "secondary";
};

const getIdentityIconConfig = (
  instrument: ProjectionInstrument,
  lifecycle: InstrumentLifecycleStatus,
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

const formatFxEquivalentText = (
  instrument: ProjectionInstrument,
  metrics: InstrumentMetricSummary,
  ctx: CardFormatContext,
): string | undefined => {
  if (instrument.currency === ctx.displayCurrency) return undefined;
  return ctx.t("portfolio.card.fxEquivalent", {
    amount: ctx.formatCurrency(
      metrics.openingBalanceDisplay,
      ctx.displayCurrency,
      { maximumFractionDigits: 0 },
    ),
    rate: ctx.formatNumber(
      getFxRate(instrument.currency, ctx.displayCurrency, ctx.fxRates),
      { maximumFractionDigits: 4 },
    ),
  });
};

const formatMonthlyYieldText = (
  metrics: InstrumentMetricSummary,
  ctx: CardFormatContext,
): string | undefined => {
  if (metrics.lifecycle !== "active") return undefined;
  return ctx.t("portfolio.card.monthlyYield", {
    amount: ctx.formatCurrency(
      metrics.monthlyYieldDisplay,
      ctx.displayCurrency,
      { maximumFractionDigits: 0, signed: true },
    ),
  });
};

export interface InstrumentCardProps {
  readonly instrument: ProjectionInstrument;
  readonly metrics: InstrumentMetricSummary;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly draftStatus?: InstrumentDraftStatus;
  readonly onEdit: (instrument: ProjectionInstrument) => void;
  readonly onOverride: (instrument: ProjectionInstrument) => void;
}

export const InstrumentCard: FC<InstrumentCardProps> = ({
  instrument,
  metrics,
  instrumentsById,
  draftStatus,
  onEdit,
  onOverride,
}) => {
  const t = useT();
  const { formatCurrency, formatNumber, formatCalendarDate } = useFormatters();
  const displayCurrency = useDisplayCurrency();
  const fxRates = useFxRates();
  const { isMobile } = useViewportLayout();

  const formatCtx: CardFormatContext = {
    displayCurrency,
    fxRates,
    t,
    formatCurrency,
    formatNumber,
  };

  return (
    <Card
      className={cn(
        "gap-0 rounded-card border-border-subtle bg-card p-4 shadow-none sm:p-5",
        draftStatus !== undefined && "border-warning/45 bg-warning-muted/15",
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
          badgeLabel={getInstrumentBadgeLabel(instrument, metrics.lifecycle, t)}
          badgeVariant={getBadgeVariant(instrument, metrics.lifecycle)}
          iconConfig={getIdentityIconConfig(instrument, metrics.lifecycle)}
          rateLabel={formatRateLabel(instrument.annualRate, formatCtx)}
          lifecycleLabel={getInstrumentLifecycleLabel(
            instrument,
            metrics.lifecycle,
            t,
            formatCalendarDate,
          )}
        />
        <CardFinancialSection
          isMobile={isMobile}
          metrics={metrics}
          nativeBalanceText={formatCurrency(
            metrics.openingBalanceNative,
            instrument.currency,
          )}
          fxEquivalentText={formatFxEquivalentText(
            instrument,
            metrics,
            formatCtx,
          )}
          monthlyYieldText={formatMonthlyYieldText(metrics, formatCtx)}
        />
      </View>

      <CardFooterSection
        isMobile={isMobile}
        instrument={instrument}
        canOverride={metrics.lifecycle === "active"}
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
