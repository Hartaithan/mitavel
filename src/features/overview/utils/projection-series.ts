import type {
  ForecastSeriesRow,
  MaturityEventRow,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import {
  PULSE_NONE,
  PULSE_PLANNED,
  PULSE_URGENT,
  URGENT_MATURITY_WINDOW_DAYS,
} from "@/features/overview/constants/horizons";
import type {
  MaturityEventsSplit,
  MonthlyBasis,
  ProjectionChartPoint,
  ProjectionHorizonSummaryData,
  ProjectionPulseKind,
} from "@/features/overview/models/overview";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { MaturityOutcome } from "@/features/projection-engine/models/maturity";
import {
  addDays,
  addMonths,
  diffDays,
  toMonthKey,
} from "@/features/projection-engine/utils/calendar-date";
import {
  computeEffectiveYield,
  type EffectiveYieldResult,
} from "@/features/projection-engine/utils/effective-yield";
import { computeHorizonSummaryWithModes } from "@/features/read-model/modifiers/horizon-summary";

const EMPTY_MATURITY_EVENTS: readonly MaturityEventRow[] = [];

interface PulseState {
  readonly pulse: number;
  readonly pulseKind: ProjectionPulseKind;
}

const PULSE_STATE_NONE: PulseState = {
  pulse: PULSE_NONE,
  pulseKind: "none",
};

const PULSE_STATE_PLANNED: PulseState = {
  pulse: PULSE_PLANNED,
  pulseKind: "planned",
};

const PULSE_STATE_URGENT: PulseState = {
  pulse: PULSE_URGENT,
  pulseKind: "urgent",
};

// extend query horizon to at least the 30-day urgent bell window (e.g. 28-day february)
export const computeMaturityQueryEndDate = (
  anchorDate: CalendarDate,
  horizonMonths: number,
): CalendarDate => {
  const horizonEndDate = addMonths(anchorDate, horizonMonths);
  const urgentWindowEndDate = addDays(anchorDate, URGENT_MATURITY_WINDOW_DAYS);
  return horizonEndDate >= urgentWindowEndDate
    ? horizonEndDate
    : urgentWindowEndDate;
};

// withdraw and fallback outcomes leave matured principal idle at 0%
export const isUrgentMaturityOutcome = (actionKind: MaturityOutcome): boolean =>
  actionKind === "withdraw" || actionKind === "withdraw_fallback";

// prioritize urgent withdraw pulses over planned rollover/transfer events in the same month
const derivePulseState = (
  maturityEvents: readonly MaturityEventRow[],
): PulseState => {
  if (maturityEvents.length === 0) return PULSE_STATE_NONE;
  if (
    maturityEvents.some((event) => isUrgentMaturityOutcome(event.actionKind))
  ) {
    return PULSE_STATE_URGENT;
  }
  return PULSE_STATE_PLANNED;
};

// separate horizon-scoped chart events from 0..30 day urgent bell events in a single pass
export const splitMaturityEvents = (
  events: readonly MaturityEventRow[],
  anchorDate: CalendarDate,
  horizonMonths: number,
): MaturityEventsSplit => {
  const forChart: MaturityEventRow[] = [];
  const byMonth = new Map<number, MaturityEventRow[]>();
  const forBell: MaturityEventRow[] = [];

  for (const event of events) {
    // exclude anchor month 0 and events beyond the active horizon from chart pulses
    if (event.monthIndex >= 1 && event.monthIndex <= horizonMonths) {
      forChart.push(event);
      const bucket = byMonth.get(event.monthIndex);
      if (bucket) {
        bucket.push(event);
      } else {
        byMonth.set(event.monthIndex, [event]);
      }
    }

    if (isUrgentMaturityOutcome(event.actionKind)) {
      const daysUntilEvent = diffDays(anchorDate, event.date);
      if (
        daysUntilEvent >= 0 &&
        daysUntilEvent <= URGENT_MATURITY_WINDOW_DAYS
      ) {
        forBell.push(event);
      }
    }
  }

  return { forChart, byMonth, forBell };
};

export const hasUrgentMaturityIndicator = (
  summary: PortfolioSummaryReadModel,
  bellEvents: readonly MaturityEventRow[],
): boolean => summary.idleCapital > 0 || bellEvents.length > 0;

export const getPortfolioTotalCapital = (
  summary: PortfolioSummaryReadModel,
): number => summary.totalActiveCapital + summary.idleCapital;

export const hasActivePortfolioCapital = (
  summary: PortfolioSummaryReadModel,
): boolean =>
  summary.totalActiveCapital > 0 && summary.perCurrencyRates.length > 0;

// single source of truth for overview effective yield defaults until tax/inflation modes land
export const computeOverviewEffectiveYield = (
  summary: PortfolioSummaryReadModel,
): EffectiveYieldResult =>
  computeEffectiveYield({
    nominalAnnualRate: summary.weightedNominalRate,
    afterTaxEnabled: false,
    inflationBasis: "off",
  });

// return null when invested capital is non-positive to avoid division by zero or NaN
const computeEarnedPctOnInvested = (
  earnedInterest: number,
  investedCapital: number,
): number | null =>
  investedCapital > 0 ? earnedInterest / investedCapital : null;

interface ChartPointInput {
  readonly index: number;
  readonly monthIndex: number;
  readonly monthKey: string;
  readonly primaryValue: number;
  readonly comparisonValue: number;
  readonly earnedInterest: number;
  readonly maturityEvents: readonly MaturityEventRow[];
}

const createChartPoint = (input: ChartPointInput): ProjectionChartPoint => {
  const { pulse, pulseKind } = derivePulseState(input.maturityEvents);
  return {
    index: input.index,
    monthIndex: input.monthIndex,
    monthKey: input.monthKey,
    primaryValue: input.primaryValue,
    comparisonValue: input.comparisonValue,
    earnedInterest: input.earnedInterest,
    pulse,
    pulseKind,
    maturityEvents: input.maturityEvents,
  };
};

// build capital series (monthIndex 0..N) with cumulative accrued interest matching horizon summary
export const buildCapitalSeries = (
  summary: PortfolioSummaryReadModel,
  rows: readonly ForecastSeriesRow[],
  anchorDate: CalendarDate,
  maturityEventsByMonth: ReadonlyMap<number, readonly MaturityEventRow[]>,
): readonly ProjectionChartPoint[] => {
  const openingCapital = getPortfolioTotalCapital(summary);
  const points: ProjectionChartPoint[] = [
    createChartPoint({
      index: 0,
      monthIndex: 0,
      monthKey: toMonthKey(anchorDate),
      primaryValue: openingCapital,
      comparisonValue: openingCapital,
      earnedInterest: 0,
      maturityEvents: EMPTY_MATURITY_EVENTS,
    }),
  ];

  let cumulativeEarnedInterest = 0;

  for (let rowIdx = 0; rowIdx < rows.length; rowIdx += 1) {
    const row = rows[rowIdx];
    cumulativeEarnedInterest += row.accruedInterestDisplay;

    points.push(
      createChartPoint({
        index: rowIdx + 1,
        monthIndex: row.monthIndex,
        monthKey: row.monthKey,
        primaryValue: row.totalCapitalDisplay,
        comparisonValue: row.investedCapitalDisplay,
        earnedInterest: cumulativeEarnedInterest,
        maturityEvents:
          maturityEventsByMonth.get(row.monthIndex) ?? EMPTY_MATURITY_EVENTS,
      }),
    );
  }

  return points;
};

// build monthly interest series (monthIndex 1..N) pairing selected basis with opposite comparison
export const buildMonthlySeries = (
  rows: readonly ForecastSeriesRow[],
  monthlyBasis: MonthlyBasis,
  maturityEventsByMonth: ReadonlyMap<number, readonly MaturityEventRow[]>,
): readonly ProjectionChartPoint[] =>
  rows.map((row, index) => {
    const isAccrued = monthlyBasis === "accrued";

    return createChartPoint({
      index,
      monthIndex: row.monthIndex,
      monthKey: row.monthKey,
      primaryValue: isAccrued
        ? row.accruedInterestDisplay
        : row.paidInterestDisplay,
      comparisonValue: isAccrued
        ? row.paidInterestDisplay
        : row.accruedInterestDisplay,
      earnedInterest: row.accruedInterestDisplay,
      maturityEvents:
        maturityEventsByMonth.get(row.monthIndex) ?? EMPTY_MATURITY_EVENTS,
    });
  });

// derive horizon summary totals from precomputed rows via the shared read-model modifier
export const buildHorizonSummary = (
  summary: PortfolioSummaryReadModel,
  rows: readonly ForecastSeriesRow[],
  anchorDate: CalendarDate,
): ProjectionHorizonSummaryData => {
  const openingCapitalDisplay = getPortfolioTotalCapital(summary);

  if (rows.length === 0) {
    return {
      horizonMonths: 0,
      endMonthKey: toMonthKey(anchorDate),
      openingCapitalDisplay,
      endingCapitalDisplay: openingCapitalDisplay,
      investedCapitalDisplay: openingCapitalDisplay,
      netContributionsDisplay: 0,
      earnedInterestDisplay: 0,
      earnedPctOnInvested: computeEarnedPctOnInvested(0, openingCapitalDisplay),
      endingIdleCapitalDisplay: summary.idleCapital,
      hasIdleCapitalWarning: summary.idleCapital > 0,
    };
  }

  const horizon = computeHorizonSummaryWithModes(rows);
  const investedCapitalDisplay =
    openingCapitalDisplay + horizon.totalNetContributionsDisplay;

  return {
    horizonMonths: rows.length,
    endMonthKey: rows[rows.length - 1].monthKey,
    openingCapitalDisplay,
    endingCapitalDisplay: horizon.endingCapitalDisplay,
    investedCapitalDisplay,
    netContributionsDisplay: horizon.totalNetContributionsDisplay,
    earnedInterestDisplay: horizon.totalAccruedInterestDisplay,
    earnedPctOnInvested: computeEarnedPctOnInvested(
      horizon.totalAccruedInterestDisplay,
      investedCapitalDisplay,
    ),
    endingIdleCapitalDisplay: horizon.endingIdleCapitalDisplay,
    hasIdleCapitalWarning: horizon.endingIdleCapitalDisplay > 0,
  };
};
