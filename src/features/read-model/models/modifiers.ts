export type ComputeAnnualTaxFn = (
  annualPaidInterest: number,
  calendarYear: number,
) => number;

export interface HorizonSummaryOptions {
  // annual decimal ratio (e.g. 0.08 for 8%)
  readonly inflationRate?: number;
  readonly computeAnnualTax?: ComputeAnnualTaxFn;
}

export interface HorizonSeriesPoint {
  readonly monthIndex: number;
  readonly monthKey: string;
  readonly nominalCapitalDisplay: number;
  readonly realCapitalDisplay: number;
  readonly nominalMonthlyRunRateDisplay: number;
  readonly realMonthlyRunRateDisplay: number;
  readonly nominalPaidInterestDisplay: number;
  readonly realPaidInterestDisplay: number;
}

export interface HorizonSummaryResult {
  readonly monthCount: number;
  readonly endingCapitalDisplay: number;
  readonly endingActiveBalanceDisplay: number;
  readonly endingIdleCapitalDisplay: number;
  readonly endingMonthlyRunRateDisplay: number;
  readonly endingWeightedRateDisplay: number;
  readonly totalNetContributionsDisplay: number;
  readonly totalPaidInterestDisplay: number;
  readonly totalAccruedInterestDisplay: number;
  readonly totalTaxDisplay: number;
  readonly netPaidInterestDisplay: number;
  // post-horizon estimate: endingCapitalDisplay minus cumulative annual tax
  readonly endingCapitalAfterTaxDisplay: number;
  readonly endingCapitalReal: number;
  readonly endingCapitalAfterTaxReal: number;
  readonly endingMonthlyRunRateReal: number;
  readonly totalPaidInterestReal: number;
  readonly totalTaxReal: number;
  readonly netPaidInterestReal: number;
  // fisher real yield: (1 + afterTaxRate) / (1 + inflationRate) - 1
  readonly effectiveRealYieldRate: number;
  readonly points: readonly HorizonSeriesPoint[];
}

export interface ExpensesOverlayOptions {
  readonly monthlyExpensesDisplay: number;
  readonly indexByInflation?: boolean;
  readonly inflationRate?: number;
}

export interface ExpensesOverlayPoint {
  readonly monthIndex: number;
  readonly monthKey: string;
  readonly monthlyIncomeDisplay: number;
  readonly monthlyExpensesDisplay: number;
  readonly surplusOrShortfallDisplay: number;
  // uncapped income/expenses ratio, or null when monthly expenses are zero
  readonly coverageRatio: number | null;
  readonly isCovered: boolean;
}

export interface ExpensesOverlayResult {
  readonly points: readonly ExpensesOverlayPoint[];
  readonly openingCoverageRatio: number | null;
  readonly endingCoverageRatio: number | null;
  readonly openingSurplusOrShortfallDisplay: number;
  readonly endingSurplusOrShortfallDisplay: number;
  readonly crossoverMonthIndex: number | null;
  readonly crossoverMonthKey: string | null;
}
