import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowEvent,
  CashFlowRule,
  CashFlowWarning,
} from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type {
  MaturityEvent,
  MaturityWarning,
} from "@/features/projection-engine/models/maturity";
import type {
  InstrumentFinalState,
  InstrumentSnapshot,
  InterestPayoutEvent,
  IntradayHooks,
  SimulationWarning,
} from "@/features/projection-engine/models/simulation";
import type { CurrencyCode, FxRateTable } from "@/models/currency";

export interface CurrencyBreakdown<T> {
  readonly byCurrency: Readonly<Partial<Record<CurrencyCode, T>>>;
  readonly inDisplayCurrency: T;
}

export type PortfolioWarning =
  SimulationWarning | MaturityWarning | CashFlowWarning;

export type PortfolioWarningCode = PortfolioWarning["code"];

export interface PortfolioProjectionInput {
  readonly instruments: readonly ProjectionInstrument[];
  readonly cashFlowRules?: readonly CashFlowRule[];
  readonly calculationAnchorDate: CalendarDate;
  readonly horizonMonths: number;
  readonly displayCurrency?: CurrencyCode;
  readonly fxRates?: FxRateTable;
  readonly onTaxAndExpenseOutflow?: IntradayHooks["onTaxAndExpenseOutflow"];
}

export interface PortfolioSnapshotMetrics {
  readonly activeBalance: number;
  readonly cumulativeIdleCapital: number;
  readonly totalCapital: number;
  readonly cumulativeInterestWithdrawn: number;
  readonly monthlyRunRate: number;
  readonly weightedAverageRate: number;
}

export interface MonthlySnapshotMetrics extends PortfolioSnapshotMetrics {
  readonly monthlyPaidInterest: number;
  readonly monthlyAccruedInterest: number;
}

export interface OpeningPortfolioSnapshot {
  readonly date: CalendarDate;
  readonly instruments: readonly InstrumentSnapshot[];
  readonly metrics: CurrencyBreakdown<PortfolioSnapshotMetrics>;
}

export interface MonthlyPortfolioSnapshot {
  readonly date: CalendarDate;
  readonly monthKey: string;
  readonly instruments: readonly InstrumentSnapshot[];
  readonly metrics: CurrencyBreakdown<MonthlySnapshotMetrics>;
}

export interface PrincipalTotals {
  readonly openingCapital: number;
  readonly netContributions: number;
  readonly investedCapital: number;
}

export interface ProjectionTotalsMetrics {
  readonly endingCapital: {
    readonly active: number;
    readonly idle: number;
    readonly total: number;
  };
  readonly principal: PrincipalTotals;
  readonly interest: {
    readonly accrued: number;
    readonly paid: number;
    readonly routed: number;
    readonly withdrawn: number;
  };
  readonly cashFlows: {
    readonly contributions: number;
    readonly withdrawals: number;
  };
  readonly maturities: {
    readonly rolledOver: number;
    readonly transferred: number;
    readonly withdrawn: number;
  };
}

export type PortfolioProjectionTotals =
  CurrencyBreakdown<ProjectionTotalsMetrics>;

export interface PortfolioProjectionEvents {
  readonly payouts: readonly InterestPayoutEvent[];
  readonly maturities: readonly MaturityEvent[];
  readonly cashFlows: readonly CashFlowEvent[];
}

export interface PortfolioProjectionResult {
  readonly calculationAnchorDate: CalendarDate;
  readonly endDate: CalendarDate;
  readonly horizonMonths: number;
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
  readonly openingSnapshot: OpeningPortfolioSnapshot;
  readonly instruments: readonly InstrumentFinalState[];
  readonly monthlySnapshots: readonly MonthlyPortfolioSnapshot[];
  readonly events: PortfolioProjectionEvents;
  readonly totals: PortfolioProjectionTotals;
  readonly warnings: readonly PortfolioWarning[];
}
