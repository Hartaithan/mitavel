import { CURRENCY_CODES } from "@/constants/currencies";
import type {
  CurrencyWeightedRate,
  InstrumentMetricSummary,
  PortfolioMetricsResult,
  PortfolioSummaryMetrics,
  SparklineTrend,
} from "@/features/portfolio/models/portfolio";
import { classifyInstrumentLifecycle } from "@/features/portfolio/utils/portfolio-predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { PortfolioProjectionResult } from "@/features/projection-engine/models/portfolio-projection";
import type {
  InstrumentLifecycleStatus as EngineLifecycleStatus,
  InstrumentSnapshot,
} from "@/features/projection-engine/models/simulation";
import type { CurrencyCode, CurrencyConverter } from "@/models/currency";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { indexById } from "@/utils/collection";
import { roundToCurrencyMinorUnits } from "@/utils/currency";
import { createCurrencyConverter } from "@/utils/currency-converter";

const TREND_EPSILON = 1e-9;

interface SparklineEntry {
  readonly status: EngineLifecycleStatus;
  readonly balance: number;
}

interface BuildInstrumentMetricParams {
  readonly instrument: ProjectionInstrument;
  readonly calculationAnchorDate: CalendarDate;
  readonly trajectory: readonly SparklineEntry[];
  readonly openingById: ReadonlyMap<InstrumentId, InstrumentSnapshot>;
  readonly displayCurrency: CurrencyCode;
  readonly converter: CurrencyConverter;
}

// order currencies deterministically with displayCurrency first
const getOrderedCurrencies = (
  displayCurrency: CurrencyCode,
): readonly CurrencyCode[] => [
  displayCurrency,
  ...CURRENCY_CODES.filter((code) => code !== displayCurrency),
];

// collect weighted nominal rates for currencies holding active capital
const buildPerCurrencyRates = (
  projection: PortfolioProjectionResult,
  displayCurrency: CurrencyCode,
): readonly CurrencyWeightedRate[] => {
  const { byCurrency } = projection.openingSnapshot.metrics;
  const rates: CurrencyWeightedRate[] = [];
  for (const currency of getOrderedCurrencies(displayCurrency)) {
    const metrics = byCurrency[currency];
    if (metrics === undefined || metrics.activeBalance <= 0) continue;
    rates.push({
      currency,
      weightedRate: metrics.weightedAverageRate,
      totalBalanceNative: metrics.activeBalance,
    });
  }
  return rates;
};

// build balance and status trajectories per instrument in one pass over snapshots
const buildTrajectoriesByInstrumentId = (
  projection: PortfolioProjectionResult,
): ReadonlyMap<InstrumentId, readonly SparklineEntry[]> => {
  const trajectories = new Map<InstrumentId, SparklineEntry[]>();
  const snapshots = [
    projection.openingSnapshot,
    ...projection.monthlySnapshots,
  ];
  for (const snapshot of snapshots) {
    for (const item of snapshot.instruments) {
      const entry: SparklineEntry = {
        status: item.status,
        balance: item.balance,
      };
      const existing = trajectories.get(item.id);
      if (existing === undefined) {
        trajectories.set(item.id, [entry]);
      } else {
        existing.push(entry);
      }
    }
  }
  return trajectories;
};

// classify sparkline movement across active months while keeping natural maturity nominal
const classifySparklineTrend = (
  trajectory: readonly SparklineEntry[],
): SparklineTrend => {
  if (trajectory.length < 2) return "nominal";
  const activeBalances = trajectory
    .filter((entry) => entry.status === "active")
    .map((entry) => entry.balance);
  if (activeBalances.length < 2) return "nominal";
  const first = activeBalances[0];
  const last = activeBalances[activeBalances.length - 1];
  if (last - first > TREND_EPSILON) return "positive";
  if (first - last > TREND_EPSILON) return "negative";
  return "nominal";
};

// build per-instrument opening balance, monthly yield, and sparkline summary
const buildInstrumentMetricSummary = ({
  instrument,
  calculationAnchorDate,
  trajectory,
  openingById,
  displayCurrency,
  converter,
}: BuildInstrumentMetricParams): InstrumentMetricSummary => {
  const lifecycle = classifyInstrumentLifecycle(
    instrument,
    calculationAnchorDate,
  );
  const openingBalanceNative =
    openingById.get(instrument.id)?.balance ?? instrument.balance;
  const openingBalanceDisplay = converter.convert(
    openingBalanceNative,
    instrument.currency,
    displayCurrency,
    { round: true },
  );
  let monthlyYieldNative = 0;
  let monthlyYieldDisplay = 0;
  if (lifecycle === "active") {
    monthlyYieldNative = roundToCurrencyMinorUnits(
      (openingBalanceNative * instrument.annualRate) / 12,
      instrument.currency,
    );
    monthlyYieldDisplay = converter.convert(
      monthlyYieldNative,
      instrument.currency,
      displayCurrency,
      { round: true },
    );
  }

  return {
    instrumentId: instrument.id,
    lifecycle,
    openingBalanceNative,
    openingBalanceDisplay,
    monthlyYieldNative,
    monthlyYieldDisplay,
    sparklinePoints: trajectory.map((entry) => entry.balance),
    sparklineTrend: classifySparklineTrend(trajectory),
  };
};

// build portfolio-level summary metrics from the opening projection snapshot
const buildPortfolioSummary = (
  projection: PortfolioProjectionResult,
  calculationAnchorDate: CalendarDate,
): PortfolioSummaryMetrics => {
  const openingDisplay = projection.openingSnapshot.metrics.inDisplayCurrency;
  return {
    displayCurrency: projection.displayCurrency,
    calculationAnchorDate,
    totalActiveCapital: openingDisplay.activeBalance,
    monthlyPassiveIncome: openingDisplay.monthlyRunRate,
    weightedNominalRate: openingDisplay.weightedAverageRate,
    perCurrencyRates: buildPerCurrencyRates(
      projection,
      projection.displayCurrency,
    ),
    idleCapital: openingDisplay.cumulativeIdleCapital,
  };
};

// compute portfolio summary and per-instrument metrics anchored at calculationAnchorDate
export const computePortfolioMetrics = (
  projection: PortfolioProjectionResult,
  snapshot: PortfolioSnapshot,
): PortfolioMetricsResult => {
  const converter = createCurrencyConverter(projection.fxRates);
  const openingById = indexById(projection.openingSnapshot.instruments);
  const trajectoriesById = buildTrajectoriesByInstrumentId(projection);
  const byInstrumentId = new Map<InstrumentId, InstrumentMetricSummary>();
  let active = 0;
  let planned = 0;
  let matured = 0;

  for (const instrument of snapshot.instruments) {
    const summary = buildInstrumentMetricSummary({
      instrument,
      calculationAnchorDate: snapshot.calculationAnchorDate,
      trajectory: trajectoriesById.get(instrument.id) ?? [],
      openingById,
      displayCurrency: projection.displayCurrency,
      converter,
    });
    byInstrumentId.set(instrument.id, summary);
    if (summary.lifecycle === "active") active += 1;
    else if (summary.lifecycle === "planned") planned += 1;
    else matured += 1;
  }

  return {
    summary: buildPortfolioSummary(projection, snapshot.calculationAnchorDate),
    counts: { active, planned, matured },
    byInstrumentId,
  };
};
