import type {
  MaturityEventRow,
  PortfolioSummaryPerCurrencyRate,
} from "@/database/models/repository";
import { HORIZON_PRESETS } from "@/features/overview/constants/horizons";
import type {
  MonthlyBasis,
  ProjectionChartPoint,
  ProjectionMetric,
} from "@/features/overview/models/overview";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { MaturityOutcome } from "@/features/projection-engine/models/maturity";
import type { I18n } from "@/i18n/models/i18n";
import type { CurrencyCode, GetFxRateFn } from "@/models/currency";

type MaturityDetailTranslationKey =
  | "overview.chart.pointDetailMaturityWithdraw"
  | "overview.chart.pointDetailMaturityRollover"
  | "overview.chart.pointDetailMaturityTransfer";

const MATURITY_OUTCOME_KEY_MAP: Readonly<
  Record<MaturityOutcome, MaturityDetailTranslationKey>
> = {
  withdraw: "overview.chart.pointDetailMaturityWithdraw",
  withdraw_fallback: "overview.chart.pointDetailMaturityWithdraw",
  rollover: "overview.chart.pointDetailMaturityRollover",
  transfer: "overview.chart.pointDetailMaturityTransfer",
};

const formatMaturityEvent = (i18n: I18n, event: MaturityEventRow): string =>
  i18n.t(MATURITY_OUTCOME_KEY_MAP[event.actionKind], {
    name: event.instrumentName,
  });

export const normalizeDisplayedZero = (
  amount: number,
  threshold = 0.5,
): number => (Math.abs(amount) < threshold ? 0 : amount);

export const resolveSignedToneClass = (
  amount: number,
  neutralClass: string,
): string => {
  if (amount > 0) return "text-positive";
  if (amount < 0) return "text-negative";
  return neutralClass;
};

// append day 01 so YYYY-MM month keys pass strict ISO calendar date validation
export const formatMonthKeyLabel = (i18n: I18n, monthKey: string): string =>
  i18n.formatters.formatCalendarDate(`${monthKey}-01`, "monthYear");

export const formatForecastRangeSubtitle = (
  i18n: I18n,
  anchorDate: CalendarDate,
  endMonthKey: string,
): string => {
  const startLabel = i18n.formatters.formatCalendarDate(
    anchorDate,
    "monthYear",
  );
  const endLabel = formatMonthKeyLabel(i18n, endMonthKey);
  return i18n.t("templates.forecastRange", {
    range: `${startLabel} - ${endLabel}`,
  });
};

export const formatHorizonLabel = (
  i18n: I18n,
  horizonMonths: number,
): string => {
  const preset = HORIZON_PRESETS.find((item) => item.months === horizonMonths);
  if (preset) return i18n.t(preset.labelKey);
  return i18n.t("overview.chart.customHorizonLabel", { count: horizonMonths });
};

export const formatCompactChartAmount = (
  i18n: I18n,
  amount: number,
  maximumFractionDigits = 1,
  signed = false,
): string =>
  i18n.formatters.formatNumber(amount, {
    notation: "compact",
    minimumFractionDigits: 0,
    maximumFractionDigits,
    signed,
  });

export const formatPerCurrencyRatesInline = (
  i18n: I18n,
  rates: readonly PortfolioSummaryPerCurrencyRate[],
): string => {
  if (rates.length === 0) return "";
  return rates
    .map((item) =>
      i18n.t("portfolio.summary.perCurrencyRate", {
        currency: item.currency,
        rate: i18n.formatters.formatNumber(item.weightedRate * 100, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }),
      }),
    )
    .join(" · ");
};

// keep up to 4 decimals for sub-unit rates (e.g. 1 RUB = 0.0111 USD) to avoid rounding to 0.01
export const formatFxRatePrecision = (i18n: I18n, rate: number): string =>
  i18n.formatters.formatNumber(rate, {
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.abs(rate) < 1 ? 4 : 2,
  });

// format foreign-currency fx pairs relative to the active display currency, or null if single-currency
export const formatActiveFxContext = (
  i18n: I18n,
  perCurrencyRates: readonly PortfolioSummaryPerCurrencyRate[],
  displayCurrency: CurrencyCode,
  getRate: GetFxRateFn,
): string | null => {
  const foreignRates = perCurrencyRates.filter(
    (entry) => entry.currency !== displayCurrency,
  );
  if (foreignRates.length === 0) return null;

  return foreignRates
    .map((entry) =>
      i18n.t("overview.yield.fxRatePair", {
        from: entry.currency,
        to: displayCurrency,
        rate: formatFxRatePrecision(
          i18n,
          getRate(entry.currency, displayCurrency),
        ),
      }),
    )
    .join(" · ");
};

// summarize anchor state, regular accrual, or the primary maturity event with overflow count
export const formatPointEventSummary = (
  i18n: I18n,
  point: ProjectionChartPoint,
): string => {
  if (point.monthIndex === 0) {
    return i18n.t("overview.chart.pointDetailAnchor");
  }
  if (point.maturityEvents.length === 0) {
    return i18n.t("overview.chart.pointDetailNoEvents");
  }

  const primary = formatMaturityEvent(i18n, point.maturityEvents[0]);
  if (point.maturityEvents.length === 1) return primary;

  return i18n.t("overview.chart.pointDetailMoreEvents", {
    primary,
    count: point.maturityEvents.length - 1,
  });
};

export const formatPointComparisonText = (
  i18n: I18n,
  point: ProjectionChartPoint,
  metric: ProjectionMetric,
  monthlyBasis: MonthlyBasis,
): string => {
  const amount = formatCompactChartAmount(
    i18n,
    point.comparisonValue,
    1,
    false,
  );
  if (metric === "capital") {
    return i18n.t("overview.chart.pointDetailInvested", { amount });
  }

  const basis =
    monthlyBasis === "accrued"
      ? i18n.t("overview.chart.basisPaid")
      : i18n.t("overview.chart.basisAccrued");
  return i18n.t("overview.chart.pointDetailBasisComparison", { basis, amount });
};

export const formatScrubberValueText = (
  i18n: I18n,
  point: ProjectionChartPoint,
  displayCurrency: CurrencyCode,
): string => {
  const date = formatMonthKeyLabel(i18n, point.monthKey);
  const value = i18n.formatters.formatCurrency(
    normalizeDisplayedZero(point.primaryValue),
    displayCurrency,
    { maximumFractionDigits: 0 },
  );
  return i18n.t("overview.chart.scrubberValue", { date, value });
};
