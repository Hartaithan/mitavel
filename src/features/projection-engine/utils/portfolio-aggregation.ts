import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowEvent } from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  CurrencyIdleMap,
  MaturityEvent,
} from "@/features/projection-engine/models/maturity";
import type {
  MonthlyPortfolioSnapshot,
  MonthlySnapshotMetrics,
  NativeCurrencyMetrics,
  NativeMonthlyPortfolioSnapshot,
  NativeOpeningPortfolioSnapshot,
  OpeningPortfolioSnapshot,
  PortfolioProjectionTotals,
  PortfolioSnapshotMetrics,
  ProjectionTotalsMetrics,
} from "@/features/projection-engine/models/portfolio-projection";
import type {
  AccrualEngineResult,
  InstrumentSnapshot,
  InterestPayoutEvent,
} from "@/features/projection-engine/models/simulation";
import { toMonthKey } from "@/features/projection-engine/utils/calendar-date";
import { computeMinMonthlyAttribution } from "@/features/projection-engine/utils/monthly-interest-attribution";
import {
  computeActiveMetrics,
  computeMonthlyCurrencyMetrics,
  convertMonthlyMetricsToDisplay,
  convertOpeningMetricsToDisplay,
  type MonthlyMetricInput,
} from "@/features/projection-engine/utils/portfolio-snapshot-metrics";
import {
  buildNativePortfolioTotals,
  convertTotalsToDisplay,
  type CurrencyDisplayContext,
  isWithdrawnPayout,
  type NativeAggregationContext,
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

const EMPTY_PAYOUTS: readonly InterestPayoutEvent[] = [];
const EMPTY_MATURITIES: readonly MaturityEvent[] = [];

// compare YYYY-MM month keys lexicographically
const compareMonthKeys = (left: string, right: string): number =>
  left < right ? -1 : left > right ? 1 : 0;

// collect and sort all currencies appearing in instruments, idle balances, or events
const collectSortedCurrencies = (
  params: AggregateNativePortfolioProjectionParams,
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

// build opening snapshot metrics in native currencies without FX conversion
const buildNativeOpeningSnapshot = (
  ctx: NativeAggregationContext,
): NativeOpeningPortfolioSnapshot => {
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
    metricsByCurrency: byCurrency,
  };
};

interface DatedEvent {
  readonly date: CalendarDate;
}

interface MutableMonthCursorState<TEvent extends DatedEvent> {
  readonly byMonth: ReadonlyMap<string, readonly TEvent[]>;
  readonly sortedMonthKeys: readonly string[];
  readonly totalsByCurrency: Map<CurrencyCode, number>;
  cursor: number;
}

// group dated events by YYYY-MM in a single pass
const groupEventsByMonth = <TEvent extends DatedEvent>(
  events: readonly TEvent[],
): ReadonlyMap<string, readonly TEvent[]> => {
  const grouped = new Map<string, TEvent[]>();
  for (const event of events) {
    const monthKey = toMonthKey(event.date);
    let bucket = grouped.get(monthKey);
    if (bucket === undefined) {
      bucket = [];
      grouped.set(monthKey, bucket);
    }
    bucket.push(event);
  }
  return grouped;
};

// build month-bucket cursor with optional initial per-currency totals
const createMonthCursorState = <TEvent extends DatedEvent>(
  events: readonly TEvent[],
  initialTotals?: Map<CurrencyCode, number>,
): MutableMonthCursorState<TEvent> => {
  const byMonth = groupEventsByMonth(events);
  return {
    byMonth,
    sortedMonthKeys: Array.from(byMonth.keys()).sort(compareMonthKeys),
    totalsByCurrency: initialTotals ?? new Map<CurrencyCode, number>(),
    cursor: 0,
  };
};

// accumulate all completed month buckets strictly before targetMonthKey
const advanceMonthCursor = <TEvent extends DatedEvent>(
  state: MutableMonthCursorState<TEvent>,
  targetMonthKey: string,
  accumulateEvent: (totals: Map<CurrencyCode, number>, event: TEvent) => void,
): void => {
  while (
    state.cursor < state.sortedMonthKeys.length &&
    state.sortedMonthKeys[state.cursor] < targetMonthKey
  ) {
    const bucket = state.byMonth.get(state.sortedMonthKeys[state.cursor]);
    if (bucket !== undefined) {
      for (const event of bucket) {
        accumulateEvent(state.totalsByCurrency, event);
      }
    }
    state.cursor += 1;
  }
};

// initialize running idle balances per currency from pre-anchor idle capital
const createInitialIdleTotals = (
  ctx: NativeAggregationContext,
): Map<CurrencyCode, number> => {
  const totals = new Map<CurrencyCode, number>();
  for (const currency of ctx.currencies) {
    totals.set(currency, ctx.initialIdleByCurrency[currency] ?? 0);
  }
  return totals;
};

// add withdrawn maturity principal into running per-currency idle total
const accumulateMaturityIdle = (
  totals: Map<CurrencyCode, number>,
  event: MaturityEvent,
): void => {
  totals.set(
    event.currency,
    (totals.get(event.currency) ?? 0) + event.withdrawnAmount,
  );
};

// add withdrawn interest payout into running per-currency withdrawn total
const accumulateWithdrawnPayout = (
  totals: Map<CurrencyCode, number>,
  event: InterestPayoutEvent,
): void => {
  if (!isWithdrawnPayout(event)) return;
  totals.set(event.currency, (totals.get(event.currency) ?? 0) + event.amount);
};

// index prior snapshot unroundedAccrued by instrument id once per snapshot
const buildPrevAccruedById = (
  instruments: readonly InstrumentSnapshot[],
): ReadonlyMap<InstrumentId, number> => {
  const map = new Map<InstrumentId, number>();
  for (const snapshot of instruments) {
    map.set(snapshot.id, snapshot.unroundedAccrued);
  }
  return map;
};

// build enriched monthly portfolio snapshots in non-decreasing monthKey order
const buildNativeMonthlySnapshots = (
  ctx: NativeAggregationContext,
): readonly NativeMonthlyPortfolioSnapshot[] => {
  const snapshotMonthKeys = new Set<string>(
    ctx.accrualResult.monthlySnapshots.map((s) => toMonthKey(s.date)),
  );
  const minMonthlyByMonth = computeMinMonthlyAttribution(
    ctx,
    snapshotMonthKeys,
  );
  const maturityCursor = createMonthCursorState(
    ctx.maturityEvents,
    createInitialIdleTotals(ctx),
  );
  const payoutCursor = createMonthCursorState(ctx.accrualResult.payoutEvents);
  const results: NativeMonthlyPortfolioSnapshot[] = [];
  let prevInstruments = ctx.openingInstruments;

  for (const snapshot of ctx.accrualResult.monthlySnapshots) {
    const monthKey = toMonthKey(snapshot.date);
    advanceMonthCursor(maturityCursor, monthKey, accumulateMaturityIdle);
    advanceMonthCursor(payoutCursor, monthKey, accumulateWithdrawnPayout);

    const byCurrency: MutableCurrencyRecord<MonthlySnapshotMetrics> = {};
    const metricInput: MonthlyMetricInput = {
      snapshot,
      prevAccruedById: buildPrevAccruedById(prevInstruments),
      monthPayouts: payoutCursor.byMonth.get(monthKey) ?? EMPTY_PAYOUTS,
      monthMaturities: maturityCursor.byMonth.get(monthKey) ?? EMPTY_MATURITIES,
      priorIdleByCurrency: maturityCursor.totalsByCurrency,
      priorWithdrawnByCurrency: payoutCursor.totalsByCurrency,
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
      monthKey,
      instruments: snapshot.instruments,
      metricsByCurrency: byCurrency,
    });
    prevInstruments = snapshot.instruments;
  }
  return results;
};

export interface AggregateNativePortfolioProjectionParams {
  readonly instruments: readonly ProjectionInstrument[];
  readonly accrualResult: AccrualEngineResult;
  readonly openingInstruments: readonly InstrumentSnapshot[];
  readonly initialIdleByCurrency: CurrencyIdleMap;
  readonly maturityEvents: readonly MaturityEvent[];
  readonly cashFlowEvents: readonly CashFlowEvent[];
}

export interface AggregateNativePortfolioProjectionResult {
  readonly currencies: readonly CurrencyCode[];
  readonly openingSnapshot: NativeOpeningPortfolioSnapshot;
  readonly monthlySnapshots: readonly NativeMonthlyPortfolioSnapshot[];
  readonly totalsByCurrency: NativeCurrencyMetrics<ProjectionTotalsMetrics>;
}

export interface AttachDisplayAggregationParams {
  readonly currencies?: readonly CurrencyCode[];
  readonly openingSnapshot: NativeOpeningPortfolioSnapshot;
  readonly monthlySnapshots: readonly NativeMonthlyPortfolioSnapshot[];
  readonly totalsByCurrency: NativeCurrencyMetrics<ProjectionTotalsMetrics>;
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
}

export interface AggregatePortfolioProjectionParams extends AggregateNativePortfolioProjectionParams {
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
}

export interface AggregatePortfolioProjectionResult {
  readonly openingSnapshot: OpeningPortfolioSnapshot;
  readonly monthlySnapshots: readonly MonthlyPortfolioSnapshot[];
  readonly totals: PortfolioProjectionTotals;
}

// aggregate multi-currency simulation outputs into native snapshots and totals
export const aggregateNativePortfolioProjection = (
  params: AggregateNativePortfolioProjectionParams,
): AggregateNativePortfolioProjectionResult => {
  const ctx: NativeAggregationContext = {
    currencies: collectSortedCurrencies(params),
    calculationAnchorDate: params.accrualResult.calculationAnchorDate,
    instrumentsById: indexById(params.instruments),
    openingInstruments: params.openingInstruments,
    initialIdleByCurrency: params.initialIdleByCurrency,
    accrualResult: params.accrualResult,
    maturityEvents: params.maturityEvents,
    cashFlowEvents: params.cashFlowEvents,
  };
  const openingSnapshot = buildNativeOpeningSnapshot(ctx);
  const monthlySnapshots = buildNativeMonthlySnapshots(ctx);
  const endingSnapshot =
    monthlySnapshots.length > 0
      ? monthlySnapshots[monthlySnapshots.length - 1]
      : openingSnapshot;

  return {
    currencies: ctx.currencies,
    openingSnapshot,
    monthlySnapshots,
    totalsByCurrency: buildNativePortfolioTotals(
      ctx,
      openingSnapshot,
      endingSnapshot,
    ),
  };
};

// add currency keys present with defined metrics in a currency-indexed record
const addRecordCurrencies = <T>(
  target: Set<CurrencyCode>,
  record: NativeCurrencyMetrics<T>,
): void => {
  for (const [key, value] of Object.entries(record)) {
    if (value !== undefined && isCurrencyCode(key)) {
      target.add(key);
    }
  }
};

// derive sorted currency union across optional currencies and all native records
const resolveDisplayCurrencies = (
  params: AttachDisplayAggregationParams,
): readonly CurrencyCode[] => {
  const currencies = new Set<CurrencyCode>(params.currencies);
  addRecordCurrencies(currencies, params.openingSnapshot.metricsByCurrency);
  for (const snapshot of params.monthlySnapshots) {
    addRecordCurrencies(currencies, snapshot.metricsByCurrency);
  }
  addRecordCurrencies(currencies, params.totalsByCurrency);
  return Array.from(currencies).sort(compareIds);
};

// attach display-currency metrics and totals using pre-validated display context
export const attachDisplayWithContext = (
  native: AggregateNativePortfolioProjectionResult,
  ctx: CurrencyDisplayContext,
): AggregatePortfolioProjectionResult => {
  const openingSnapshot: OpeningPortfolioSnapshot = {
    date: native.openingSnapshot.date,
    instruments: native.openingSnapshot.instruments,
    metrics: {
      byCurrency: native.openingSnapshot.metricsByCurrency,
      inDisplayCurrency: convertOpeningMetricsToDisplay(
        ctx,
        native.openingSnapshot.metricsByCurrency,
      ),
    },
  };
  const monthlySnapshots: readonly MonthlyPortfolioSnapshot[] =
    native.monthlySnapshots.map((snapshot) => ({
      date: snapshot.date,
      monthKey: snapshot.monthKey,
      instruments: snapshot.instruments,
      metrics: {
        byCurrency: snapshot.metricsByCurrency,
        inDisplayCurrency: convertMonthlyMetricsToDisplay(
          ctx,
          snapshot.metricsByCurrency,
        ),
      },
    }));

  return {
    openingSnapshot,
    monthlySnapshots,
    totals: {
      byCurrency: native.totalsByCurrency,
      inDisplayCurrency: convertTotalsToDisplay(ctx, native.totalsByCurrency),
    },
  };
};

// attach display-currency metrics and totals onto native projection outputs
export const attachDisplayCurrencyAggregation = (
  params: AttachDisplayAggregationParams,
): AggregatePortfolioProjectionResult => {
  const currencies = resolveDisplayCurrencies(params);
  const ctx: CurrencyDisplayContext = {
    currencies,
    displayCurrency: assertCurrencyCode(
      params.displayCurrency,
      "displayCurrency",
    ),
    converter: createCurrencyConverter(params.fxRates),
  };
  return attachDisplayWithContext(
    {
      currencies,
      openingSnapshot: params.openingSnapshot,
      monthlySnapshots: params.monthlySnapshots,
      totalsByCurrency: params.totalsByCurrency,
    },
    ctx,
  );
};

// aggregate multi-currency simulation outputs into snapshots and totals
export const aggregatePortfolioProjection = (
  params: AggregatePortfolioProjectionParams,
): AggregatePortfolioProjectionResult => {
  const native = aggregateNativePortfolioProjection(params);
  return attachDisplayWithContext(native, {
    currencies: native.currencies,
    displayCurrency: assertCurrencyCode(
      params.displayCurrency,
      "displayCurrency",
    ),
    converter: createCurrencyConverter(params.fxRates),
  });
};
