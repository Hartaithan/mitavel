import type { ForecastSeriesRow } from "@/database/models/repository";
import type {
  ExpensesOverlayOptions,
  ExpensesOverlayPoint,
  ExpensesOverlayResult,
} from "@/features/read-model/models/modifiers";
import {
  indexByInflation as applyInflationIndex,
  assertValidInflationRate,
} from "@/features/read-model/modifiers/inflation";

const EMPTY_EXPENSES_OVERLAY: ExpensesOverlayResult = {
  points: [],
  openingCoverageRatio: null,
  endingCoverageRatio: null,
  openingSurplusOrShortfallDisplay: 0,
  endingSurplusOrShortfallDisplay: 0,
  crossoverMonthIndex: null,
  crossoverMonthKey: null,
};

const assertValidOverlayOptions = (
  monthlyExpensesDisplay: number,
  inflationRate: number,
): void => {
  if (!Number.isFinite(monthlyExpensesDisplay) || monthlyExpensesDisplay < 0) {
    throw new RangeError(
      `Invalid monthlyExpensesDisplay: ${monthlyExpensesDisplay}`,
    );
  }
  assertValidInflationRate(inflationRate);
};

const resolveIndexedExpenses = (
  monthlyExpensesDisplay: number,
  monthIndex: number,
  indexByInflation: boolean,
  inflationRate: number,
): number => {
  if (!indexByInflation) return monthlyExpensesDisplay;
  return applyInflationIndex(monthlyExpensesDisplay, monthIndex, inflationRate);
};

const toExpensesOverlayPoint = (
  row: ForecastSeriesRow,
  monthlyExpensesDisplay: number,
  indexByInflation: boolean,
  inflationRate: number,
): ExpensesOverlayPoint => {
  const indexedExpenses = resolveIndexedExpenses(
    monthlyExpensesDisplay,
    row.monthIndex,
    indexByInflation,
    inflationRate,
  );
  const surplusOrShortfallDisplay = row.monthlyRunRateDisplay - indexedExpenses;
  // zero expenses means no active expense target, so coverage is null and not covered
  const coverageRatio =
    indexedExpenses > 0 ? row.monthlyRunRateDisplay / indexedExpenses : null;
  const isCovered =
    indexedExpenses > 0 && row.monthlyRunRateDisplay >= indexedExpenses;

  return {
    monthIndex: row.monthIndex,
    monthKey: row.monthKey,
    monthlyIncomeDisplay: row.monthlyRunRateDisplay,
    monthlyExpensesDisplay: indexedExpenses,
    surplusOrShortfallDisplay,
    coverageRatio,
    isCovered,
  };
};

// evaluate monthly expense coverage, surplus/shortfall, and first crossover month
export const applyExpensesOverlay = (
  rows: readonly ForecastSeriesRow[],
  options: ExpensesOverlayOptions,
): ExpensesOverlayResult => {
  const inflationRate = options.inflationRate ?? 0;
  assertValidOverlayOptions(options.monthlyExpensesDisplay, inflationRate);
  if (rows.length === 0) return EMPTY_EXPENSES_OVERLAY;

  const indexByInflation = options.indexByInflation ?? false;
  const points: ExpensesOverlayPoint[] = [];
  let crossoverMonthIndex: number | null = null;
  let crossoverMonthKey: string | null = null;

  for (const row of rows) {
    const point = toExpensesOverlayPoint(
      row,
      options.monthlyExpensesDisplay,
      indexByInflation,
      inflationRate,
    );
    points.push(point);
    if (crossoverMonthIndex === null && point.isCovered) {
      crossoverMonthIndex = point.monthIndex;
      crossoverMonthKey = point.monthKey;
    }
  }

  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];

  return {
    points,
    openingCoverageRatio: firstPoint.coverageRatio,
    endingCoverageRatio: lastPoint.coverageRatio,
    openingSurplusOrShortfallDisplay: firstPoint.surplusOrShortfallDisplay,
    endingSurplusOrShortfallDisplay: lastPoint.surplusOrShortfallDisplay,
    crossoverMonthIndex,
    crossoverMonthKey,
  };
};
