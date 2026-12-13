import { isMinMonthlySavings } from "@/features/projection-engine/engine/predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { InstrumentId } from "@/features/projection-engine/models/instrument";
import type {
  InstrumentSnapshot,
  InterestPayoutEvent,
  MonthlySnapshot,
} from "@/features/projection-engine/models/simulation";
import {
  daysInMonth,
  diffDays,
  parseCalendarDate,
} from "@/features/projection-engine/utils/calendar-date";
import {
  type AggregationContext,
  getRequiredInstrument,
  isWithdrawnPayout,
} from "@/features/projection-engine/utils/portfolio-totals";
import type { CurrencyCode } from "@/models/currency";

export type MinMonthlyAttributionMap = ReadonlyMap<
  string,
  ReadonlyMap<CurrencyCode, number>
>;

export interface MonthlyAccrualInput {
  readonly snapshot: MonthlySnapshot;
  readonly prevInstruments: readonly InstrumentSnapshot[];
}

export interface MonthlyPayoutSums {
  readonly cumulativeWithdrawn: number;
  readonly monthlyPaid: number;
}

interface PriorMonthBounds {
  readonly priorMonthKey: string;
  readonly firstDayOfPriorMonth: CalendarDate;
  readonly lastDayOfPriorMonth: CalendarDate;
}

// return the lexically latest calendar date among candidates
const maxCalendarDate = (
  first: CalendarDate,
  second: CalendarDate,
  third?: CalendarDate,
): CalendarDate => {
  let latest = first > second ? first : second;
  if (third !== undefined && third > latest) latest = third;
  return latest;
};

// format YYYY-MM and prior-month date boundaries from a calendar date
const resolvePriorMonthBounds = (date: CalendarDate): PriorMonthBounds => {
  const { year, month } = parseCalendarDate(date);
  const priorYear = month === 1 ? year - 1 : year;
  const priorMonth = month === 1 ? 12 : month - 1;
  const priorMonthKey = `${String(priorYear).padStart(4, "0")}-${String(priorMonth).padStart(2, "0")}`;
  const lastDay = String(daysInMonth(priorYear, priorMonth)).padStart(2, "0");
  return {
    priorMonthKey,
    firstDayOfPriorMonth: `${priorMonthKey}-01` as CalendarDate,
    lastDayOfPriorMonth: `${priorMonthKey}-${lastDay}` as CalendarDate,
  };
};

// scale min_monthly_balance payout by in-window active days for mid-month anchors
const scaleMinMonthlyAmount = (
  ctx: AggregationContext,
  payout: InterestPayoutEvent,
  bounds: PriorMonthBounds,
): number => {
  const anchorMonthKey = ctx.calculationAnchorDate.slice(0, 7);
  const isMidMonthAnchor = parseCalendarDate(ctx.calculationAnchorDate).day > 1;
  if (bounds.priorMonthKey !== anchorMonthKey || !isMidMonthAnchor) {
    return payout.unroundedAmount;
  }
  const instrument = getRequiredInstrument(
    ctx.instrumentsById,
    payout.sourceInstrumentId,
  );
  const totalStart = maxCalendarDate(
    bounds.firstDayOfPriorMonth,
    instrument.startDate,
    instrument.balanceAnchorDate,
  );
  const windowStart = maxCalendarDate(
    ctx.calculationAnchorDate,
    instrument.startDate,
  );
  const totalDays = Math.max(
    0,
    diffDays(totalStart, bounds.lastDayOfPriorMonth) + 1,
  );
  const windowDays = Math.max(
    0,
    diffDays(windowStart, bounds.lastDayOfPriorMonth) + 1,
  );
  return totalDays > 0 ? payout.unroundedAmount * (windowDays / totalDays) : 0;
};

// attribute min_monthly_balance 1st-of-month payouts back to their accrual month
export const computeMinMonthlyAttribution = (
  ctx: AggregationContext,
  snapshotMonthKeys: ReadonlySet<string>,
): MinMonthlyAttributionMap => {
  const byMonthAndCurrency = new Map<string, Map<CurrencyCode, number>>();
  for (const payout of ctx.accrualResult.payoutEvents) {
    const instrument = getRequiredInstrument(
      ctx.instrumentsById,
      payout.sourceInstrumentId,
    );
    if (!isMinMonthlySavings(instrument)) continue;
    const bounds = resolvePriorMonthBounds(payout.date);
    if (!snapshotMonthKeys.has(bounds.priorMonthKey)) continue;
    const attributed = scaleMinMonthlyAmount(ctx, payout, bounds);
    let monthMap = byMonthAndCurrency.get(bounds.priorMonthKey);
    if (monthMap === undefined) {
      monthMap = new Map<CurrencyCode, number>();
      byMonthAndCurrency.set(bounds.priorMonthKey, monthMap);
    }
    monthMap.set(
      payout.currency,
      (monthMap.get(payout.currency) ?? 0) + attributed,
    );
  }
  return byMonthAndCurrency;
};

// compute unrounded monthly accrued interest for non-min_monthly_balance instruments
export const computeNonMinMonthlyAccrued = (
  ctx: AggregationContext,
  input: MonthlyAccrualInput,
  currency: CurrencyCode,
): number => {
  const monthKey = input.snapshot.date.slice(0, 7);
  const prevAccruedById = new Map<InstrumentId, number>(
    input.prevInstruments.map((s) => [s.id, s.unroundedAccrued]),
  );
  const paidInMonthById = new Map<InstrumentId, number>();
  for (const payout of ctx.accrualResult.payoutEvents) {
    if (payout.currency !== currency || payout.date.slice(0, 7) !== monthKey) {
      continue;
    }
    paidInMonthById.set(
      payout.sourceInstrumentId,
      (paidInMonthById.get(payout.sourceInstrumentId) ?? 0) +
        payout.unroundedAmount,
    );
  }
  let accruedSum = 0;
  for (const endSnap of input.snapshot.instruments) {
    const instrument = getRequiredInstrument(ctx.instrumentsById, endSnap.id);
    if (instrument.currency !== currency || isMinMonthlySavings(instrument)) {
      continue;
    }
    const prevAccrued = prevAccruedById.get(endSnap.id) ?? 0;
    const paidInMonth = paidInMonthById.get(endSnap.id) ?? 0;
    accruedSum += endSnap.unroundedAccrued - prevAccrued + paidInMonth;
  }
  return accruedSum;
};

// sum cumulative withdrawn interest and monthly paid interest for one currency
export const computeMonthlyPayoutSums = (
  ctx: AggregationContext,
  snapshotDate: CalendarDate,
  currency: CurrencyCode,
): MonthlyPayoutSums => {
  const monthKey = snapshotDate.slice(0, 7);
  let cumulativeWithdrawn = 0;
  let monthlyPaid = 0;
  for (const payout of ctx.accrualResult.payoutEvents) {
    if (payout.currency !== currency) continue;
    if (payout.date <= snapshotDate && isWithdrawnPayout(payout)) {
      cumulativeWithdrawn += payout.amount;
    }
    if (payout.date.slice(0, 7) === monthKey) {
      monthlyPaid += payout.amount;
    }
  }
  return { cumulativeWithdrawn, monthlyPaid };
};
