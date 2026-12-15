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
  OpeningPortfolioSnapshot,
  PortfolioProjectionTotals,
  PrincipalTotals,
  ProjectionTotalsMetrics,
} from "@/features/projection-engine/models/portfolio-projection";
import type {
  AccrualEngineResult,
  InstrumentSnapshot,
  InterestPayoutEvent,
} from "@/features/projection-engine/models/simulation";
import type { CurrencyCode, CurrencyConverter } from "@/models/currency";
import { roundToCurrencyMinorUnits } from "@/utils/currency";

export interface CurrencyDisplayContext {
  readonly currencies: readonly CurrencyCode[];
  readonly displayCurrency: CurrencyCode;
  readonly converter: CurrencyConverter;
}

export interface AggregationContext extends CurrencyDisplayContext {
  readonly calculationAnchorDate: CalendarDate;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly openingInstruments: readonly InstrumentSnapshot[];
  readonly initialIdleByCurrency: CurrencyIdleMap;
  readonly accrualResult: AccrualEngineResult;
  readonly maturityEvents: readonly MaturityEvent[];
  readonly cashFlowEvents: readonly CashFlowEvent[];
}

export type CurrencyRecord<T> = Readonly<Partial<Record<CurrencyCode, T>>>;
export type EndingPortfolioSnapshot =
  OpeningPortfolioSnapshot | MonthlyPortfolioSnapshot;

type MutableCurrencyRecord<T> = Partial<Record<CurrencyCode, T>>;
type DisplayFieldSelector<T> = (metrics: T) => number;
type DisplaySummer<T> = (selectValue: DisplayFieldSelector<T>) => number;
type EndingCapitalTotals = ProjectionTotalsMetrics["endingCapital"];
type InterestTotals = ProjectionTotalsMetrics["interest"];
type CashFlowTotals = ProjectionTotalsMetrics["cashFlows"];
type MaturityTotals = ProjectionTotalsMetrics["maturities"];

// create a summer that converts each currency field into displayCurrency and rounds
export const createDisplaySummer =
  <T>(
    ctx: CurrencyDisplayContext,
    byCurrency: CurrencyRecord<T>,
  ): DisplaySummer<T> =>
  (selectValue) => {
    let total = 0;
    for (const currency of ctx.currencies) {
      const metrics = byCurrency[currency];
      if (metrics === undefined) continue;
      total += ctx.converter.convert(
        selectValue(metrics),
        currency,
        ctx.displayCurrency,
      );
    }
    return roundToCurrencyMinorUnits(total, ctx.displayCurrency);
  };

// look up instrument by id or throw RangeError when missing
export const getRequiredInstrument = (
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
  id: InstrumentId,
): ProjectionInstrument => {
  const instrument = instrumentsById.get(id);
  if (instrument === undefined) {
    throw new RangeError(`Unknown instrument "${id}" in projection snapshot.`);
  }
  return instrument;
};

// check whether payout routing counts as withdrawn interest
export const isWithdrawnPayout = (payout: InterestPayoutEvent): boolean =>
  payout.routingOutcome === "withdraw" ||
  payout.routingOutcome === "withdraw_fallback";

// compute total accrued, paid, routed, and withdrawn interest for one currency
const computeInterestTotals = (
  ctx: AggregationContext,
  currency: CurrencyCode,
): InterestTotals => {
  let accruedSum = 0;
  for (const state of ctx.accrualResult.instruments) {
    const instrument = getRequiredInstrument(ctx.instrumentsById, state.id);
    if (instrument.currency === currency) {
      accruedSum += state.totalAccrued;
    }
  }

  let paidSum = 0;
  let routedSum = 0;
  let withdrawnSum = 0;
  for (const payout of ctx.accrualResult.payoutEvents) {
    if (payout.currency !== currency) continue;
    paidSum += payout.amount;
    if (payout.routingOutcome === "transfer") {
      routedSum += payout.amount;
    } else if (isWithdrawnPayout(payout)) {
      withdrawnSum += payout.amount;
    }
  }

  return {
    accrued: roundToCurrencyMinorUnits(accruedSum, currency),
    paid: roundToCurrencyMinorUnits(paidSum, currency),
    routed: roundToCurrencyMinorUnits(routedSum, currency),
    withdrawn: roundToCurrencyMinorUnits(withdrawnSum, currency),
  };
};

// compute total applied contributions and withdrawals for one currency
const computeCashFlowTotals = (
  ctx: AggregationContext,
  currency: CurrencyCode,
): CashFlowTotals => {
  let contributionsSum = 0;
  let withdrawalsSum = 0;
  for (const event of ctx.cashFlowEvents) {
    if (event.currency !== currency) continue;
    if (event.direction === "contribution") {
      contributionsSum += event.appliedAmount;
    } else {
      withdrawalsSum += event.appliedAmount;
    }
  }

  return {
    contributions: roundToCurrencyMinorUnits(contributionsSum, currency),
    withdrawals: roundToCurrencyMinorUnits(withdrawalsSum, currency),
  };
};

// compute total rolledOver, transferred, and withdrawn maturity amounts for one currency
const computeMaturityTotals = (
  ctx: AggregationContext,
  currency: CurrencyCode,
): MaturityTotals => {
  let rolledOverSum = 0;
  let transferredSum = 0;
  let withdrawnSum = 0;
  for (const event of ctx.maturityEvents) {
    if (event.currency !== currency) continue;
    if (event.outcome === "rollover") {
      rolledOverSum += event.movedAmount;
    } else if (event.outcome === "transfer") {
      transferredSum += event.movedAmount;
    }
    withdrawnSum += event.withdrawnAmount;
  }

  return {
    rolledOver: roundToCurrencyMinorUnits(rolledOverSum, currency),
    transferred: roundToCurrencyMinorUnits(transferredSum, currency),
    withdrawn: roundToCurrencyMinorUnits(withdrawnSum, currency),
  };
};

// build ending capital totals with rounded active + idle sum
const buildEndingCapitalTotals = (
  active: number,
  idle: number,
  currency: CurrencyCode,
): EndingCapitalTotals => ({
  active,
  idle,
  total: roundToCurrencyMinorUnits(active + idle, currency),
});

// build principal totals from opening capital and cash-flow totals
const buildPrincipalTotals = (
  openingCapital: number,
  cashFlows: CashFlowTotals,
  currency: CurrencyCode,
): PrincipalTotals => {
  const netContributions = roundToCurrencyMinorUnits(
    cashFlows.contributions - cashFlows.withdrawals,
    currency,
  );
  return {
    openingCapital,
    netContributions,
    investedCapital: roundToCurrencyMinorUnits(
      openingCapital + netContributions,
      currency,
    ),
  };
};

// aggregate native currency totals into displayCurrency
const convertTotalsToDisplay = (
  ctx: CurrencyDisplayContext,
  byCurrency: CurrencyRecord<ProjectionTotalsMetrics>,
): ProjectionTotalsMetrics => {
  const sum = createDisplaySummer(ctx, byCurrency);
  const cashFlows: CashFlowTotals = {
    contributions: sum((totals) => totals.cashFlows.contributions),
    withdrawals: sum((totals) => totals.cashFlows.withdrawals),
  };

  return {
    endingCapital: buildEndingCapitalTotals(
      sum((totals) => totals.endingCapital.active),
      sum((totals) => totals.endingCapital.idle),
      ctx.displayCurrency,
    ),
    principal: buildPrincipalTotals(
      sum((totals) => totals.principal.openingCapital),
      cashFlows,
      ctx.displayCurrency,
    ),
    interest: {
      accrued: sum((totals) => totals.interest.accrued),
      paid: sum((totals) => totals.interest.paid),
      routed: sum((totals) => totals.interest.routed),
      withdrawn: sum((totals) => totals.interest.withdrawn),
    },
    cashFlows,
    maturities: {
      rolledOver: sum((totals) => totals.maturities.rolledOver),
      transferred: sum((totals) => totals.maturities.transferred),
      withdrawn: sum((totals) => totals.maturities.withdrawn),
    },
  };
};

// build portfolio-level totals in native currencies and displayCurrency
export const buildPortfolioTotals = (
  ctx: AggregationContext,
  openingSnapshot: OpeningPortfolioSnapshot,
  endingSnapshot: EndingPortfolioSnapshot,
): PortfolioProjectionTotals => {
  const byCurrency: MutableCurrencyRecord<ProjectionTotalsMetrics> = {};

  for (const currency of ctx.currencies) {
    const endingMetrics = endingSnapshot.metrics.byCurrency[currency];
    const cashFlows = computeCashFlowTotals(ctx, currency);
    const openingCapital =
      openingSnapshot.metrics.byCurrency[currency]?.totalCapital ?? 0;

    byCurrency[currency] = {
      endingCapital: buildEndingCapitalTotals(
        endingMetrics?.activeBalance ?? 0,
        endingMetrics?.cumulativeIdleCapital ?? 0,
        currency,
      ),
      principal: buildPrincipalTotals(openingCapital, cashFlows, currency),
      interest: computeInterestTotals(ctx, currency),
      cashFlows,
      maturities: computeMaturityTotals(ctx, currency),
    };
  }

  return {
    byCurrency,
    inDisplayCurrency: convertTotalsToDisplay(ctx, byCurrency),
  };
};
