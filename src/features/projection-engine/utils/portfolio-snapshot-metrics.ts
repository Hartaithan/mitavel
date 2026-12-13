import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  MonthlySnapshotMetrics,
  PortfolioSnapshotMetrics,
} from "@/features/projection-engine/models/portfolio-projection";
import type {
  InstrumentSnapshot,
  MonthlySnapshot,
} from "@/features/projection-engine/models/simulation";
import {
  computeMonthlyPayoutSums,
  computeNonMinMonthlyAccrued,
  type MinMonthlyAttributionMap,
} from "@/features/projection-engine/utils/monthly-interest-attribution";
import {
  type AggregationContext,
  createDisplaySummer,
  type CurrencyDisplayContext,
  type CurrencyRecord,
  getRequiredInstrument,
} from "@/features/projection-engine/utils/portfolio-totals";
import type { CurrencyCode } from "@/models/currency";
import { roundToCurrencyMinorUnits } from "@/utils/currency";

export interface ActiveMetrics {
  readonly activeBalance: number;
  readonly monthlyRunRate: number;
}

export interface MonthlyMetricInput {
  readonly snapshot: MonthlySnapshot;
  readonly prevInstruments: readonly InstrumentSnapshot[];
  readonly minMonthlyByMonth: MinMonthlyAttributionMap;
}

// sum active balances and annualized monthly run-rate for one currency
export const computeActiveMetrics = (
  snapshots: readonly InstrumentSnapshot[],
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
  currency: CurrencyCode,
): ActiveMetrics => {
  let balanceSum = 0;
  let runRateSum = 0;
  for (const snapshot of snapshots) {
    const instrument = getRequiredInstrument(instrumentsById, snapshot.id);
    if (instrument.currency !== currency || snapshot.status !== "active") {
      continue;
    }
    balanceSum += snapshot.balance;
    runRateSum += (snapshot.balance * instrument.annualRate) / 12;
  }
  return {
    activeBalance: roundToCurrencyMinorUnits(balanceSum, currency),
    monthlyRunRate: roundToCurrencyMinorUnits(runRateSum, currency),
  };
};

// aggregate opening snapshot metrics into displayCurrency
export const convertOpeningMetricsToDisplay = (
  ctx: CurrencyDisplayContext,
  byCurrency: CurrencyRecord<PortfolioSnapshotMetrics>,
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
  };
};

// sum initial idle capital and cumulative withdrawn maturities up to snapshotDate
const sumCumulativeIdleCapital = (
  ctx: AggregationContext,
  snapshotDate: CalendarDate,
  currency: CurrencyCode,
): number => {
  let idleSum = ctx.initialIdleByCurrency[currency] ?? 0;
  for (const event of ctx.maturityEvents) {
    if (event.currency === currency && event.date <= snapshotDate) {
      idleSum += event.withdrawnAmount;
    }
  }
  return roundToCurrencyMinorUnits(idleSum, currency);
};

// compute monthly snapshot metrics for a single native currency
export const computeMonthlyCurrencyMetrics = (
  ctx: AggregationContext,
  input: MonthlyMetricInput,
  currency: CurrencyCode,
): MonthlySnapshotMetrics => {
  const monthKey = input.snapshot.date.slice(0, 7);
  const { activeBalance, monthlyRunRate } = computeActiveMetrics(
    input.snapshot.instruments,
    ctx.instrumentsById,
    currency,
  );
  const cumulativeIdleCapital = sumCumulativeIdleCapital(
    ctx,
    input.snapshot.date,
    currency,
  );
  const payouts = computeMonthlyPayoutSums(ctx, input.snapshot.date, currency);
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
  byCurrency: CurrencyRecord<MonthlySnapshotMetrics>,
): MonthlySnapshotMetrics => {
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
    cumulativeInterestWithdrawn: sum((m) => m.cumulativeInterestWithdrawn),
    monthlyRunRate: sum((m) => m.monthlyRunRate),
    monthlyPaidInterest: sum((m) => m.monthlyPaidInterest),
    monthlyAccruedInterest: sum((m) => m.monthlyAccruedInterest),
  };
};
