import type { CashFlowEvent } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type {
  CurrencyIdleMap,
  MaturityEvent,
} from "@/features/projection-engine/models/maturity";
import type {
  MonthlyPortfolioSnapshot,
  MonthlySnapshotMetrics,
  OpeningPortfolioSnapshot,
  PortfolioProjectionTotals,
  PortfolioSnapshotMetrics,
} from "@/features/projection-engine/models/portfolio-projection";
import type {
  AccrualEngineResult,
  InstrumentSnapshot,
} from "@/features/projection-engine/models/simulation";
import { computeMinMonthlyAttribution } from "@/features/projection-engine/utils/monthly-interest-attribution";
import {
  computeActiveMetrics,
  computeMonthlyCurrencyMetrics,
  convertMonthlyMetricsToDisplay,
  convertOpeningMetricsToDisplay,
  type MonthlyMetricInput,
} from "@/features/projection-engine/utils/portfolio-snapshot-metrics";
import {
  type AggregationContext,
  buildPortfolioTotals,
} from "@/features/projection-engine/utils/portfolio-totals";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import { compareIds, indexById } from "@/utils/collection";
import {
  assertCurrencyCode,
  isCurrencyCode,
  roundToCurrencyMinorUnits,
} from "@/utils/currency";
import { createCurrencyConverter } from "@/utils/currency-converter";

type MutableCurrencyRecord<T> = Partial<Record<CurrencyCode, T>>;

// collect and sort all currencies appearing in instruments, idle balances, or events
const collectSortedCurrencies = (
  params: AggregatePortfolioProjectionParams,
): readonly CurrencyCode[] => {
  const currencies = new Set<CurrencyCode>();
  for (const instrument of params.instruments) {
    currencies.add(instrument.currency);
  }
  for (const [key, amount] of Object.entries(params.initialIdleByCurrency)) {
    if (amount !== undefined && isCurrencyCode(key)) currencies.add(key);
  }
  for (const event of params.accrualResult.payoutEvents) {
    currencies.add(event.currency);
  }
  for (const event of params.maturityEvents) currencies.add(event.currency);
  for (const event of params.cashFlowEvents) currencies.add(event.currency);
  return Array.from(currencies).sort(compareIds);
};

// build opening snapshot metrics in native currencies and displayCurrency
const buildOpeningSnapshot = (
  ctx: AggregationContext,
): OpeningPortfolioSnapshot => {
  const byCurrency: MutableCurrencyRecord<PortfolioSnapshotMetrics> = {};
  for (const currency of ctx.currencies) {
    const { activeBalance, monthlyRunRate, weightedAverageRate } =
      computeActiveMetrics(
        ctx.openingInstruments,
        ctx.instrumentsById,
        currency,
      );
    const cumulativeIdleCapital = roundToCurrencyMinorUnits(
      ctx.initialIdleByCurrency[currency] ?? 0,
      currency,
    );
    byCurrency[currency] = {
      activeBalance,
      cumulativeIdleCapital,
      totalCapital: roundToCurrencyMinorUnits(
        activeBalance + cumulativeIdleCapital,
        currency,
      ),
      cumulativeInterestWithdrawn: 0,
      monthlyRunRate,
      weightedAverageRate,
    };
  }
  return {
    date: ctx.calculationAnchorDate,
    instruments: ctx.openingInstruments,
    metrics: {
      byCurrency,
      inDisplayCurrency: convertOpeningMetricsToDisplay(ctx, byCurrency),
    },
  };
};

// build enriched monthly portfolio snapshots in native currencies and displayCurrency
const buildMonthlySnapshots = (
  ctx: AggregationContext,
): readonly MonthlyPortfolioSnapshot[] => {
  const snapshotMonthKeys = new Set<string>(
    ctx.accrualResult.monthlySnapshots.map((s) => s.date.slice(0, 7)),
  );
  const minMonthlyByMonth = computeMinMonthlyAttribution(
    ctx,
    snapshotMonthKeys,
  );
  const results: MonthlyPortfolioSnapshot[] = [];
  let prevInstruments = ctx.openingInstruments;

  for (const snapshot of ctx.accrualResult.monthlySnapshots) {
    const byCurrency: MutableCurrencyRecord<MonthlySnapshotMetrics> = {};
    const metricInput: MonthlyMetricInput = {
      snapshot,
      prevInstruments,
      minMonthlyByMonth,
    };
    for (const currency of ctx.currencies) {
      byCurrency[currency] = computeMonthlyCurrencyMetrics(
        ctx,
        metricInput,
        currency,
      );
    }
    results.push({
      date: snapshot.date,
      monthKey: snapshot.date.slice(0, 7),
      instruments: snapshot.instruments,
      metrics: {
        byCurrency,
        inDisplayCurrency: convertMonthlyMetricsToDisplay(ctx, byCurrency),
      },
    });
    prevInstruments = snapshot.instruments;
  }
  return results;
};

export interface AggregatePortfolioProjectionParams {
  readonly instruments: readonly ProjectionInstrument[];
  readonly accrualResult: AccrualEngineResult;
  readonly openingInstruments: readonly InstrumentSnapshot[];
  readonly initialIdleByCurrency: CurrencyIdleMap;
  readonly maturityEvents: readonly MaturityEvent[];
  readonly cashFlowEvents: readonly CashFlowEvent[];
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
}

export interface AggregatePortfolioProjectionResult {
  readonly openingSnapshot: OpeningPortfolioSnapshot;
  readonly monthlySnapshots: readonly MonthlyPortfolioSnapshot[];
  readonly totals: PortfolioProjectionTotals;
}

// aggregate multi-currency simulation outputs into snapshots and totals
export const aggregatePortfolioProjection = (
  params: AggregatePortfolioProjectionParams,
): AggregatePortfolioProjectionResult => {
  const ctx: AggregationContext = {
    currencies: collectSortedCurrencies(params),
    displayCurrency: assertCurrencyCode(
      params.displayCurrency,
      "displayCurrency",
    ),
    converter: createCurrencyConverter(params.fxRates),
    calculationAnchorDate: params.accrualResult.calculationAnchorDate,
    instrumentsById: indexById(params.instruments),
    openingInstruments: params.openingInstruments,
    initialIdleByCurrency: params.initialIdleByCurrency,
    accrualResult: params.accrualResult,
    maturityEvents: params.maturityEvents,
    cashFlowEvents: params.cashFlowEvents,
  };
  const openingSnapshot = buildOpeningSnapshot(ctx);
  const monthlySnapshots = buildMonthlySnapshots(ctx);
  const endingSnapshot =
    monthlySnapshots.length > 0
      ? monthlySnapshots[monthlySnapshots.length - 1]
      : openingSnapshot;

  return {
    openingSnapshot,
    monthlySnapshots,
    totals: buildPortfolioTotals(ctx, openingSnapshot, endingSnapshot),
  };
};
