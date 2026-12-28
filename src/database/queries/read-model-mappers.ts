import { CURRENCY_CODES } from "@/constants/currencies";
import type {
  ReadModelLifecycleStatus,
  ReadModelSparklineTrend,
  SparklinePoints,
} from "@/database/models/read-model-types";
import type {
  ForecastSeriesRow,
  MaturityEventRow,
  PortfolioInstrumentRow,
  PortfolioSummaryPerCurrencyRate,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  InstrumentKind,
} from "@/features/projection-engine/models/instrument";
import type { MaturityOutcome } from "@/features/projection-engine/models/maturity";
import type { CurrencyCode } from "@/models/currency";
import { roundToCurrencyMinorUnits } from "@/utils/currency";

export interface RawSummaryRow {
  readonly currency: CurrencyCode | null;
  readonly activeBalance: number;
  readonly idleCapital: number;
  readonly monthlyRunRate: number;
  readonly weightedRate: number;
  readonly toDisplayMultiplier: number;
}

export interface RawInstrumentRow {
  readonly instrumentId: InstrumentId;
  readonly name: string;
  readonly kind: InstrumentKind;
  readonly status: ReadModelLifecycleStatus;
  readonly statusRank: number;
  readonly currency: CurrencyCode;
  readonly annualRate: number;
  readonly openingBalanceNative: number;
  readonly monthlyYieldNative: number;
  readonly sparklinePoints: SparklinePoints;
  readonly sparklineTrend: ReadModelSparklineTrend;
  readonly maturityDate: CalendarDate | null;
  readonly startDate: CalendarDate;
  readonly toDisplayMultiplier: number;
}

export interface RawForecastGroupRow {
  readonly monthIndex: number;
  readonly monthKey: string;
  readonly rawActiveBalance: number;
  readonly rawIdleCapital: number;
  readonly rawInvestedCapital: number;
  readonly rawNetContributions: number;
  readonly rawPaidInterest: number;
  readonly rawAccruedInterest: number;
  readonly rawMonthlyRunRate: number;
  readonly rawWeightedNumerator: number;
}

export interface RawMaturityEventRow {
  readonly id: number;
  readonly date: CalendarDate;
  readonly monthIndex: number;
  readonly instrumentId: InstrumentId;
  readonly instrumentName: string;
  readonly currency: CurrencyCode;
  readonly actionKind: MaturityOutcome;
  readonly principalNative: number;
  readonly monthlyIncomeDeltaNative: number;
  readonly targetInstrumentId: InstrumentId | null;
  readonly toDisplayMultiplier: number;
}

const getOrderedCurrencies = (
  displayCurrency: CurrencyCode,
): readonly CurrencyCode[] => [
  displayCurrency,
  ...CURRENCY_CODES.filter((code) => code !== displayCurrency),
];

interface InternalPerCurrencySummary {
  readonly currency: CurrencyCode;
  readonly weightedRate: number;
  readonly totalBalanceNative: number;
  readonly convertedActive: number;
}

export const aggregatePortfolioSummary = (
  displayCurrency: CurrencyCode,
  rows: readonly RawSummaryRow[],
): PortfolioSummaryReadModel => {
  let rawActive = 0;
  let rawIdle = 0;
  let rawMonthly = 0;
  let rateBalanceTotal = 0;
  let rateWeightedSum = 0;
  const perCurrencyMap = new Map<CurrencyCode, InternalPerCurrencySummary>();

  for (const row of rows) {
    const activeBalance = Number(row.activeBalance);
    const multiplier = Number(row.toDisplayMultiplier);
    const convertedActive = activeBalance * multiplier;
    rawActive += convertedActive;
    rawIdle += Number(row.idleCapital) * multiplier;
    rawMonthly += Number(row.monthlyRunRate) * multiplier;

    if (row.currency !== null && activeBalance > 0 && convertedActive > 0) {
      const weightedRate = Number(row.weightedRate);
      rateBalanceTotal += convertedActive;
      rateWeightedSum += convertedActive * weightedRate;
      perCurrencyMap.set(row.currency, {
        currency: row.currency,
        weightedRate,
        totalBalanceNative: activeBalance,
        convertedActive,
      });
    }
  }

  const perCurrencyRates: PortfolioSummaryPerCurrencyRate[] = [];
  if (rateBalanceTotal > 0) {
    for (const code of getOrderedCurrencies(displayCurrency)) {
      const entry = perCurrencyMap.get(code);
      if (entry !== undefined) {
        perCurrencyRates.push({
          currency: entry.currency,
          weightedRate: entry.weightedRate,
          totalBalanceNative: entry.totalBalanceNative,
          activeCapitalShare: entry.convertedActive / rateBalanceTotal,
        });
      }
    }
  }

  return {
    displayCurrency,
    totalActiveCapital: roundToCurrencyMinorUnits(rawActive, displayCurrency),
    monthlyPassiveIncome: roundToCurrencyMinorUnits(
      rawMonthly,
      displayCurrency,
    ),
    weightedNominalRate:
      rateBalanceTotal > 0 ? rateWeightedSum / rateBalanceTotal : 0,
    idleCapital: roundToCurrencyMinorUnits(rawIdle, displayCurrency),
    perCurrencyRates,
  };
};

export const buildPortfolioInstrumentRow = (
  displayCurrency: CurrencyCode,
  raw: RawInstrumentRow,
): PortfolioInstrumentRow => ({
  instrumentId: raw.instrumentId,
  name: raw.name,
  kind: raw.kind,
  status: raw.status,
  statusRank: raw.statusRank,
  currency: raw.currency,
  annualRate: raw.annualRate,
  openingBalanceNative: raw.openingBalanceNative,
  openingBalanceDisplay: roundToCurrencyMinorUnits(
    raw.openingBalanceNative * raw.toDisplayMultiplier,
    displayCurrency,
  ),
  monthlyYieldNative: raw.monthlyYieldNative,
  monthlyYieldDisplay: roundToCurrencyMinorUnits(
    raw.monthlyYieldNative * raw.toDisplayMultiplier,
    displayCurrency,
  ),
  toDisplayMultiplier: raw.toDisplayMultiplier,
  sparklinePoints: raw.sparklinePoints,
  sparklineTrend: raw.sparklineTrend,
  maturityDate: raw.maturityDate,
  startDate: raw.startDate,
});

export const mapForecastSeriesRow = (
  displayCurrency: CurrencyCode,
  raw: RawForecastGroupRow,
): ForecastSeriesRow => {
  const activeBalanceDisplay = roundToCurrencyMinorUnits(
    Number(raw.rawActiveBalance),
    displayCurrency,
  );
  const idleCapitalDisplay = roundToCurrencyMinorUnits(
    Number(raw.rawIdleCapital),
    displayCurrency,
  );
  const rawActive = Number(raw.rawActiveBalance);
  return {
    monthIndex: Number(raw.monthIndex),
    monthKey: raw.monthKey,
    activeBalanceDisplay,
    idleCapitalDisplay,
    totalCapitalDisplay: roundToCurrencyMinorUnits(
      activeBalanceDisplay + idleCapitalDisplay,
      displayCurrency,
    ),
    investedCapitalDisplay: roundToCurrencyMinorUnits(
      Number(raw.rawInvestedCapital),
      displayCurrency,
    ),
    netContributionsDisplay: roundToCurrencyMinorUnits(
      Number(raw.rawNetContributions),
      displayCurrency,
    ),
    paidInterestDisplay: roundToCurrencyMinorUnits(
      Number(raw.rawPaidInterest),
      displayCurrency,
    ),
    accruedInterestDisplay: roundToCurrencyMinorUnits(
      Number(raw.rawAccruedInterest),
      displayCurrency,
    ),
    monthlyRunRateDisplay: roundToCurrencyMinorUnits(
      Number(raw.rawMonthlyRunRate),
      displayCurrency,
    ),
    weightedRateDisplay:
      rawActive > 0 ? Number(raw.rawWeightedNumerator) / rawActive : 0,
  };
};

export const buildMaturityEventRow = (
  displayCurrency: CurrencyCode,
  raw: RawMaturityEventRow,
): MaturityEventRow => ({
  id: raw.id,
  date: raw.date,
  monthIndex: raw.monthIndex,
  instrumentId: raw.instrumentId,
  instrumentName: raw.instrumentName,
  currency: raw.currency,
  actionKind: raw.actionKind,
  principalNative: raw.principalNative,
  principalDisplay: roundToCurrencyMinorUnits(
    raw.principalNative * raw.toDisplayMultiplier,
    displayCurrency,
  ),
  monthlyIncomeDeltaNative: raw.monthlyIncomeDeltaNative,
  monthlyIncomeDeltaDisplay: roundToCurrencyMinorUnits(
    raw.monthlyIncomeDeltaNative * raw.toDisplayMultiplier,
    displayCurrency,
  ),
  targetInstrumentId: raw.targetInstrumentId,
});
