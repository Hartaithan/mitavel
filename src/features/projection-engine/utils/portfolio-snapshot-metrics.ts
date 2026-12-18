import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { MaturityEvent } from "@/features/projection-engine/models/maturity";
import type {
  MonthlySnapshotMetrics,
  NativeCurrencyMetrics,
  PortfolioSnapshotMetrics,
} from "@/features/projection-engine/models/portfolio-projection";
import type {
  InstrumentSnapshot,
  InterestPayoutEvent,
  MonthlySnapshot,
} from "@/features/projection-engine/models/simulation";
import { toMonthKey } from "@/features/projection-engine/utils/calendar-date";
import {
  computeMonthlyPayoutSums,
  computeNonMinMonthlyAccrued,
  type MinMonthlyAttributionMap,
} from "@/features/projection-engine/utils/monthly-interest-attribution";
import {
  createDisplaySummer,
  type CurrencyDisplayContext,
  getRequiredInstrument,
  type NativeAggregationContext,
} from "@/features/projection-engine/utils/portfolio-totals";
import type { CurrencyCode } from "@/models/currency";
import { roundToCurrencyMinorUnits } from "@/utils/currency";

export interface ActiveMetrics {
  readonly activeBalance: number;
  readonly monthlyRunRate: number;
  readonly weightedAverageRate: number;
}

export interface MonthlyMetricInput {
  readonly snapshot: MonthlySnapshot;
  readonly prevAccruedById: ReadonlyMap<InstrumentId, number>;
  readonly monthPayouts: readonly InterestPayoutEvent[];
  readonly monthMaturities: readonly MaturityEvent[];
  readonly priorIdleByCurrency: ReadonlyMap<CurrencyCode, number>;
  readonly priorWithdrawnByCurrency: ReadonlyMap<CurrencyCode, number>;
  readonly minMonthlyByMonth: MinMonthlyAttributionMap;
}

// sum active balances, annualized monthly run-rate, and weighted average rate for one currency
export const computeActiveMetrics = (
  snapshots: readonly InstrumentSnapshot[],
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
  currency: CurrencyCode,
): ActiveMetrics => {
  let balanceSum = 0;
  let annualInterestSum = 0;
  for (const snapshot of snapshots) {
    const instrument = getRequiredInstrument(instrumentsById, snapshot.id);
    if (instrument.currency !== currency || snapshot.status !== "active") {
      continue;
    }
    balanceSum += snapshot.balance;
    annualInterestSum += snapshot.balance * instrument.annualRate;
  }
  return {
    activeBalance: roundToCurrencyMinorUnits(balanceSum, currency),
    monthlyRunRate: roundToCurrencyMinorUnits(annualInterestSum / 12, currency),
    weightedAverageRate: balanceSum > 0 ? annualInterestSum / balanceSum : 0,
  };
};

// compute active-balance weighted average annual rate across currencies in displayCurrency
const computeDisplayWeightedAverageRate = (
  ctx: CurrencyDisplayContext,
  byCurrency: NativeCurrencyMetrics<PortfolioSnapshotMetrics>,
): number => {
  let totalBalance = 0;
  let weightedSum = 0;
  for (const currency of ctx.currencies) {
    const metrics = byCurrency[currency];
    if (metrics === undefined || metrics.activeBalance <= 0) continue;
    const convertedBalance = ctx.converter.convert(
      metrics.activeBalance,
      currency,
      ctx.displayCurrency,
    );
    totalBalance += convertedBalance;
    weightedSum += convertedBalance * metrics.weightedAverageRate;
  }
  return totalBalance > 0 ? weightedSum / totalBalance : 0;
};

// aggregate opening snapshot metrics into displayCurrency
export const convertOpeningMetricsToDisplay = (
  ctx: CurrencyDisplayContext,
  byCurrency: NativeCurrencyMetrics<PortfolioSnapshotMetrics>,
): PortfolioSnapshotMetrics => {
  const sum = createDisplaySummer(ctx, byCurrency);
  const activeBalance = sum((m) => m.activeBalance);
  const cumulativeIdleCapital = sum((m) => m.cumulativeIdleCapital);
  return {
    activeBalance,
    cumulativeIdleCapital,
    totalCapital: roundToCurrencyMinorUnits(
      activeBalance + cumulativeIdleCapital,
      ctx.displayCurrency,
    ),
    cumulativeInterestWithdrawn: 0,
    monthlyRunRate: sum((m) => m.monthlyRunRate),
    weightedAverageRate: computeDisplayWeightedAverageRate(ctx, byCurrency),
  };
};

// sum prior cumulative idle capital and current-month withdrawn maturities up to snapshotDate
const sumCumulativeIdleCapital = (
  input: MonthlyMetricInput,
  currency: CurrencyCode,
): number => {
  let idleSum = input.priorIdleByCurrency.get(currency) ?? 0;
  for (const event of input.monthMaturities) {
    if (event.currency === currency && event.date <= input.snapshot.date) {
      idleSum += event.withdrawnAmount;
    }
  }
  return roundToCurrencyMinorUnits(idleSum, currency);
};

// compute monthly snapshot metrics for a single native currency
export const computeMonthlyCurrencyMetrics = (
  ctx: NativeAggregationContext,
  input: MonthlyMetricInput,
  currency: CurrencyCode,
): MonthlySnapshotMetrics => {
  const monthKey = toMonthKey(input.snapshot.date);
  const { activeBalance, monthlyRunRate, weightedAverageRate } =
    computeActiveMetrics(
      input.snapshot.instruments,
      ctx.instrumentsById,
      currency,
    );
  const cumulativeIdleCapital = sumCumulativeIdleCapital(input, currency);
  const payouts = computeMonthlyPayoutSums({
    snapshotDate: input.snapshot.date,
    monthPayouts: input.monthPayouts,
    priorWithdrawn: input.priorWithdrawnByCurrency.get(currency) ?? 0,
    currency,
  });
  const nonMinAccrued = computeNonMinMonthlyAccrued(ctx, input, currency);
  const minAccrued = input.minMonthlyByMonth.get(monthKey)?.get(currency) ?? 0;

  return {
    activeBalance,
    cumulativeIdleCapital,
    totalCapital: roundToCurrencyMinorUnits(
      activeBalance + cumulativeIdleCapital,
      currency,
    ),
    cumulativeInterestWithdrawn: roundToCurrencyMinorUnits(
      payouts.cumulativeWithdrawn,
      currency,
    ),
    monthlyRunRate,
    weightedAverageRate,
    monthlyPaidInterest: roundToCurrencyMinorUnits(
      payouts.monthlyPaid,
      currency,
    ),
    monthlyAccruedInterest: roundToCurrencyMinorUnits(
      nonMinAccrued + minAccrued,
      currency,
    ),
  };
};

// aggregate native monthly metrics into displayCurrency
export const convertMonthlyMetricsToDisplay = (
  ctx: CurrencyDisplayContext,
  byCurrency: NativeCurrencyMetrics<MonthlySnapshotMetrics>,
): MonthlySnapshotMetrics => {
  const sum = createDisplaySummer(ctx, byCurrency);
  return {
    ...convertOpeningMetricsToDisplay(ctx, byCurrency),
    cumulativeInterestWithdrawn: sum((m) => m.cumulativeInterestWithdrawn),
    monthlyPaidInterest: sum((m) => m.monthlyPaidInterest),
    monthlyAccruedInterest: sum((m) => m.monthlyAccruedInterest),
  };
};
