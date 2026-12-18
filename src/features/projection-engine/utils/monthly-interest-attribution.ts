import { isMinMonthlySavings } from "@/features/projection-engine/engine/predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { InstrumentId } from "@/features/projection-engine/models/instrument";
import type {
  InterestPayoutEvent,
  MonthlySnapshot,
} from "@/features/projection-engine/models/simulation";
import {
  daysInMonth,
  diffDays,
  parseCalendarDate,
  toMonthKey,
} from "@/features/projection-engine/utils/calendar-date";
import {
  getRequiredInstrument,
  isWithdrawnPayout,
  type NativeAggregationContext,
} from "@/features/projection-engine/utils/portfolio-totals";
import type { CurrencyCode } from "@/models/currency";

export type MinMonthlyAttributionMap = ReadonlyMap<
  string,
  ReadonlyMap<CurrencyCode, number>
>;

export interface MonthlyAccrualInput {
  readonly snapshot: MonthlySnapshot;
  readonly prevAccruedById: ReadonlyMap<InstrumentId, number>;
  readonly monthPayouts: readonly InterestPayoutEvent[];
}

export interface MonthlyPayoutSumsInput {
  readonly snapshotDate: CalendarDate;
  readonly monthPayouts: readonly InterestPayoutEvent[];
  readonly priorWithdrawn: number;
  readonly currency: CurrencyCode;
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
  ctx: NativeAggregationContext,
  payout: InterestPayoutEvent,
  bounds: PriorMonthBounds,
): number => {
  const anchorMonthKey = toMonthKey(ctx.calculationAnchorDate);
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
  ctx: NativeAggregationContext,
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
  ctx: NativeAggregationContext,
  input: MonthlyAccrualInput,
  currency: CurrencyCode,
): number => {
  const paidInMonthById = new Map<InstrumentId, number>();
  for (const payout of input.monthPayouts) {
    if (payout.currency !== currency) continue;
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
    const prevAccrued = input.prevAccruedById.get(endSnap.id) ?? 0;
    const paidInMonth = paidInMonthById.get(endSnap.id) ?? 0;
    accruedSum += endSnap.unroundedAccrued - prevAccrued + paidInMonth;
  }
  return accruedSum;
};

// sum cumulative withdrawn interest and monthly paid interest for one currency
export const computeMonthlyPayoutSums = ({
  snapshotDate,
  monthPayouts,
  priorWithdrawn,
  currency,
}: MonthlyPayoutSumsInput): MonthlyPayoutSums => {
  let cumulativeWithdrawn = priorWithdrawn;
  let monthlyPaid = 0;
  for (const payout of monthPayouts) {
    if (payout.currency !== currency || payout.date > snapshotDate) continue;
    if (isWithdrawnPayout(payout)) {
      cumulativeWithdrawn += payout.amount;
    }
    monthlyPaid += payout.amount;
  }
  return { cumulativeWithdrawn, monthlyPaid };
};
