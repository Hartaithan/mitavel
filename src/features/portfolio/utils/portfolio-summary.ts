import type {
  PortfolioSummaryPerCurrencyRate,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import type { I18n } from "@/i18n/models/i18n";
import type { CurrencyCode } from "@/models/currency";

export const ALLOCATION_RING_RADIUS = 43;
export const ALLOCATION_RING_STROKE_WIDTH = 12;
export const ALLOCATION_RING_CIRCUMFERENCE =
  2 * Math.PI * ALLOCATION_RING_RADIUS;

export const computeAllocationDashArray = (share: number): string => {
  const clamped = Math.max(0, Math.min(1, share));
  const arcLength = clamped * ALLOCATION_RING_CIRCUMFERENCE;
  return `${arcLength} ${ALLOCATION_RING_CIRCUMFERENCE}`;
};

export const formatActiveInstrumentsSubtitle = (
  i18n: I18n,
  counts: PortfolioLifecycleCounts,
): string => {
  const { t } = i18n;
  if (counts.active === 0 && counts.planned === 0) {
    return t("portfolio.summary.noActiveInstruments");
  }
  const activeLabel = t("portfolio.summary.activeInstruments", {
    count: counts.active,
  });
  if (counts.planned > 0) {
    const plannedLabel = t("portfolio.summary.plannedInstruments", {
      count: counts.planned,
    });
    return `${activeLabel} · ${plannedLabel}`;
  }
  return activeLabel;
};

const formatSingleCurrencyRate = (
  i18n: I18n,
  item: PortfolioSummaryPerCurrencyRate,
): string =>
  i18n.t("portfolio.summary.perCurrencyRate", {
    currency: item.currency,
    rate: i18n.formatters.formatNumber(item.weightedRate * 100, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }),
  });

export const formatPerCurrencyRatesSubtitle = (
  i18n: I18n,
  rates: readonly PortfolioSummaryPerCurrencyRate[],
): string => {
  if (rates.length === 0)
    return i18n.t("portfolio.summary.noActiveInstruments");
  if (rates.length === 1) return formatSingleCurrencyRate(i18n, rates[0]);

  let result = formatSingleCurrencyRate(i18n, rates[0]);
  for (let i = 1; i < rates.length; i += 1) {
    result += ` · ${formatSingleCurrencyRate(i18n, rates[i])}`;
  }
  return result;
};

export const formatAllocationSharePercent = (
  i18n: I18n,
  share: number,
): string =>
  `${i18n.formatters.formatNumber(share * 100, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })}%`;

export const formatAllocationNativeBalance = (
  i18n: I18n,
  amount: number,
  currency: CurrencyCode,
): string =>
  i18n.formatters.formatCurrency(amount, currency, {
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  });

export const formatIdleCapitalStatus = (
  i18n: I18n,
  summary: PortfolioSummaryReadModel,
): string => {
  if (summary.idleCapital > 0) {
    return i18n.t("portfolio.summary.idleUnallocated");
  }
  if (summary.totalActiveCapital > 0) {
    return i18n.t("portfolio.summary.idleAllocated");
  }
  return i18n.t("portfolio.summary.noActiveCapital");
};
