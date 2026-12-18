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

export type NativeCurrencyMetrics<T> = Readonly<
  Partial<Record<CurrencyCode, T>>
>;

export interface CurrencyBreakdown<T> {
  readonly byCurrency: NativeCurrencyMetrics<T>;
  readonly inDisplayCurrency: T;
}

export type PortfolioWarning =
  SimulationWarning | MaturityWarning | CashFlowWarning;

export type PortfolioWarningCode = PortfolioWarning["code"];

export interface NativePortfolioProjectionInput {
  readonly instruments: readonly ProjectionInstrument[];
  readonly cashFlowRules?: readonly CashFlowRule[];
  readonly calculationAnchorDate: CalendarDate;
  readonly horizonMonths: number;
  readonly onTaxAndExpenseOutflow?: IntradayHooks["onTaxAndExpenseOutflow"];
}

export interface PortfolioProjectionInput extends NativePortfolioProjectionInput {
  readonly displayCurrency?: CurrencyCode;
  readonly fxRates?: FxRateTable;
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

export interface OpeningPortfolioSnapshotBase {
  readonly date: CalendarDate;
  readonly instruments: readonly InstrumentSnapshot[];
}

export interface NativeOpeningPortfolioSnapshot extends OpeningPortfolioSnapshotBase {
  readonly metricsByCurrency: NativeCurrencyMetrics<PortfolioSnapshotMetrics>;
}

export interface OpeningPortfolioSnapshot extends OpeningPortfolioSnapshotBase {
  readonly metrics: CurrencyBreakdown<PortfolioSnapshotMetrics>;
}

export interface MonthlyPortfolioSnapshotBase {
  readonly date: CalendarDate;
  readonly monthKey: string;
  readonly instruments: readonly InstrumentSnapshot[];
}

export interface NativeMonthlyPortfolioSnapshot extends MonthlyPortfolioSnapshotBase {
  readonly metricsByCurrency: NativeCurrencyMetrics<MonthlySnapshotMetrics>;
}

export interface MonthlyPortfolioSnapshot extends MonthlyPortfolioSnapshotBase {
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

export interface PortfolioProjectionResultBase {
  readonly calculationAnchorDate: CalendarDate;
  readonly endDate: CalendarDate;
  readonly horizonMonths: number;
  readonly instruments: readonly InstrumentFinalState[];
  readonly events: PortfolioProjectionEvents;
  readonly warnings: readonly PortfolioWarning[];
}

export interface NativePortfolioProjectionResult extends PortfolioProjectionResultBase {
  readonly currencies: readonly CurrencyCode[];
  readonly openingSnapshot: NativeOpeningPortfolioSnapshot;
  readonly monthlySnapshots: readonly NativeMonthlyPortfolioSnapshot[];
  readonly totalsByCurrency: NativeCurrencyMetrics<ProjectionTotalsMetrics>;
}

export interface PortfolioProjectionResult extends PortfolioProjectionResultBase {
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
  readonly openingSnapshot: OpeningPortfolioSnapshot;
  readonly monthlySnapshots: readonly MonthlyPortfolioSnapshot[];
  readonly totals: PortfolioProjectionTotals;
}
