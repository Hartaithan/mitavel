import type { ForecastSeriesRow } from "@/database/models/repository";
import type {
  ComputeAnnualTaxFn,
  HorizonSeriesPoint,
  HorizonSummaryOptions,
  HorizonSummaryResult,
} from "@/features/read-model/models/modifiers";
import {
  assertValidInflationRate,
  discountByInflation,
} from "@/features/read-model/modifiers/inflation";

const MONTH_KEY_PATTERN = /^\d{4}-\d{2}$/;

const EMPTY_HORIZON_SUMMARY: HorizonSummaryResult = {
  monthCount: 0,
  endingCapitalDisplay: 0,
  endingActiveBalanceDisplay: 0,
  endingIdleCapitalDisplay: 0,
  endingMonthlyRunRateDisplay: 0,
  endingWeightedRateDisplay: 0,
  totalNetContributionsDisplay: 0,
  totalPaidInterestDisplay: 0,
  totalAccruedInterestDisplay: 0,
  totalTaxDisplay: 0,
  netPaidInterestDisplay: 0,
  endingCapitalAfterTaxDisplay: 0,
  endingCapitalReal: 0,
  endingCapitalAfterTaxReal: 0,
  endingMonthlyRunRateReal: 0,
  totalPaidInterestReal: 0,
  totalTaxReal: 0,
  netPaidInterestReal: 0,
  effectiveRealYieldRate: 0,
  points: [],
};

const parseCalendarYear = (monthKey: string): number => {
  if (!MONTH_KEY_PATTERN.test(monthKey)) {
    throw new RangeError(`Invalid monthKey "${monthKey}". Expected YYYY-MM.`);
  }
  return Number(monthKey.slice(0, 4));
};

const computeAnnualTaxForYear = (
  computeAnnualTax: ComputeAnnualTaxFn | undefined,
  annualPaidInterest: number,
  calendarYear: number,
): number => {
  if (!computeAnnualTax) return 0;
  const rawTax = computeAnnualTax(annualPaidInterest, calendarYear);
  if (!Number.isFinite(rawTax)) {
    throw new RangeError(`Invalid annual tax result: ${rawTax}`);
  }
  return Math.max(0, rawTax);
};

const toHorizonSeriesPoint = (
  row: ForecastSeriesRow,
  inflationRate: number,
): HorizonSeriesPoint => ({
  monthIndex: row.monthIndex,
  monthKey: row.monthKey,
  nominalCapitalDisplay: row.totalCapitalDisplay,
  realCapitalDisplay: discountByInflation(
    row.totalCapitalDisplay,
    row.monthIndex,
    inflationRate,
  ),
  nominalMonthlyRunRateDisplay: row.monthlyRunRateDisplay,
  realMonthlyRunRateDisplay: discountByInflation(
    row.monthlyRunRateDisplay,
    row.monthIndex,
    inflationRate,
  ),
  nominalPaidInterestDisplay: row.paidInterestDisplay,
  realPaidInterestDisplay: discountByInflation(
    row.paidInterestDisplay,
    row.monthIndex,
    inflationRate,
  ),
});

interface MutableYearTaxState {
  currentYear: number;
  yearPaidInterest: number;
  lastMonthIndex: number;
  totalTaxDisplay: number;
  totalTaxReal: number;
}

const createYearTaxState = (
  firstRow: ForecastSeriesRow,
): MutableYearTaxState => ({
  currentYear: parseCalendarYear(firstRow.monthKey),
  yearPaidInterest: 0,
  lastMonthIndex: firstRow.monthIndex,
  totalTaxDisplay: 0,
  totalTaxReal: 0,
});

// settle accumulated calendar-year tax and discount it at the year's last month
const flushYearTax = (
  taxState: MutableYearTaxState,
  inflationRate: number,
  computeAnnualTax?: ComputeAnnualTaxFn,
): void => {
  const annualTax = computeAnnualTaxForYear(
    computeAnnualTax,
    taxState.yearPaidInterest,
    taxState.currentYear,
  );
  taxState.totalTaxDisplay += annualTax;
  taxState.totalTaxReal += discountByInflation(
    annualTax,
    taxState.lastMonthIndex,
    inflationRate,
  );
};

const recordRowTax = (
  taxState: MutableYearTaxState,
  row: ForecastSeriesRow,
  inflationRate: number,
  computeAnnualTax?: ComputeAnnualTaxFn,
): void => {
  const rowYear = parseCalendarYear(row.monthKey);
  if (rowYear !== taxState.currentYear) {
    flushYearTax(taxState, inflationRate, computeAnnualTax);
    taxState.currentYear = rowYear;
    taxState.yearPaidInterest = 0;
  }
  taxState.yearPaidInterest += row.paidInterestDisplay;
  taxState.lastMonthIndex = row.monthIndex;
};

interface MutableHorizonAccumulation {
  totalNetContributionsDisplay: number;
  totalPaidInterestDisplay: number;
  totalAccruedInterestDisplay: number;
  totalPaidInterestReal: number;
  readonly taxState: MutableYearTaxState;
  readonly points: HorizonSeriesPoint[];
}

// accumulate period totals, discounted points, and calendar-year taxes in one pass
const accumulateHorizonRows = (
  rows: readonly ForecastSeriesRow[],
  inflationRate: number,
  computeAnnualTax?: ComputeAnnualTaxFn,
): MutableHorizonAccumulation => {
  const acc: MutableHorizonAccumulation = {
    totalNetContributionsDisplay: 0,
    totalPaidInterestDisplay: 0,
    totalAccruedInterestDisplay: 0,
    totalPaidInterestReal: 0,
    taxState: createYearTaxState(rows[0]),
    points: [],
  };

  for (const row of rows) {
    recordRowTax(acc.taxState, row, inflationRate, computeAnnualTax);

    const point = toHorizonSeriesPoint(row, inflationRate);
    acc.points.push(point);
    acc.totalNetContributionsDisplay += row.netContributionsDisplay;
    acc.totalPaidInterestDisplay += row.paidInterestDisplay;
    acc.totalAccruedInterestDisplay += row.accruedInterestDisplay;
    acc.totalPaidInterestReal += point.realPaidInterestDisplay;
  }

  flushYearTax(acc.taxState, inflationRate, computeAnnualTax);
  return acc;
};

const computeEffectiveTaxRatio = (
  totalPaidInterestDisplay: number,
  totalTaxDisplay: number,
): number => {
  if (totalPaidInterestDisplay <= 0) return 0;
  return Math.min(1, Math.max(0, totalTaxDisplay / totalPaidInterestDisplay));
};

// compute fisher effective real yield from ending nominal rate and horizon tax share
const computeEffectiveRealYieldRate = (
  endingWeightedRateDisplay: number,
  totalPaidInterestDisplay: number,
  totalTaxDisplay: number,
  inflationRate: number,
): number => {
  const effectiveTaxRatio = computeEffectiveTaxRatio(
    totalPaidInterestDisplay,
    totalTaxDisplay,
  );
  const afterTaxRate = endingWeightedRateDisplay * (1 - effectiveTaxRatio);
  return (1 + afterTaxRate) / (1 + inflationRate) - 1;
};

// compute nominal, after-tax, and inflation-discounted horizon totals in a single pass
export const computeHorizonSummaryWithModes = (
  rows: readonly ForecastSeriesRow[],
  options?: HorizonSummaryOptions,
): HorizonSummaryResult => {
  const inflationRate = options?.inflationRate ?? 0;
  assertValidInflationRate(inflationRate);
  if (rows.length === 0) return EMPTY_HORIZON_SUMMARY;

  const acc = accumulateHorizonRows(
    rows,
    inflationRate,
    options?.computeAnnualTax,
  );
  const lastRow = rows[rows.length - 1];
  const lastPoint = acc.points[acc.points.length - 1];
  const { totalTaxDisplay, totalTaxReal } = acc.taxState;
  // post-horizon tax estimate subtracting cumulative tax from ending capital
  const endingCapitalAfterTaxDisplay =
    lastRow.totalCapitalDisplay - totalTaxDisplay;

  return {
    monthCount: rows.length,
    endingCapitalDisplay: lastRow.totalCapitalDisplay,
    endingActiveBalanceDisplay: lastRow.activeBalanceDisplay,
    endingIdleCapitalDisplay: lastRow.idleCapitalDisplay,
    endingMonthlyRunRateDisplay: lastRow.monthlyRunRateDisplay,
    endingWeightedRateDisplay: lastRow.weightedRateDisplay,
    totalNetContributionsDisplay: acc.totalNetContributionsDisplay,
    totalPaidInterestDisplay: acc.totalPaidInterestDisplay,
    totalAccruedInterestDisplay: acc.totalAccruedInterestDisplay,
    totalTaxDisplay,
    netPaidInterestDisplay: acc.totalPaidInterestDisplay - totalTaxDisplay,
    endingCapitalAfterTaxDisplay,
    endingCapitalReal: lastPoint.realCapitalDisplay,
    endingCapitalAfterTaxReal: discountByInflation(
      endingCapitalAfterTaxDisplay,
      lastRow.monthIndex,
      inflationRate,
    ),
    endingMonthlyRunRateReal: lastPoint.realMonthlyRunRateDisplay,
    totalPaidInterestReal: acc.totalPaidInterestReal,
    totalTaxReal,
    netPaidInterestReal: acc.totalPaidInterestReal - totalTaxReal,
    effectiveRealYieldRate: computeEffectiveRealYieldRate(
      lastRow.weightedRateDisplay,
      acc.totalPaidInterestDisplay,
      totalTaxDisplay,
      inflationRate,
    ),
    points: acc.points,
  };
};
