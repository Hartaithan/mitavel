import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { CurrencyCode } from "@/models/currency";

export const INTRADAY_PHASES = [
  "daily_accrual",
  "interest_payout",
  "payout_routing",
  "maturity_transition",
  "scheduled_cash_flow",
  "tax_and_expense_outflow",
] as const;

export type IntradayPhase = (typeof INTRADAY_PHASES)[number];

export type InstrumentLifecycleStatus = "dormant" | "active" | "matured";

export type PayoutRoutingOutcome =
  "capitalize" | "transfer" | "withdraw" | "withdraw_fallback";

export interface InterestPayoutEvent {
  readonly date: CalendarDate;
  readonly sourceInstrumentId: InstrumentId;
  readonly currency: CurrencyCode;
  readonly amount: number;
  readonly unroundedAmount: number;
  readonly routingOutcome: PayoutRoutingOutcome;
  readonly targetInstrumentId?: InstrumentId;
  readonly isMaturityPayout: boolean;
}

export type RoutingValidationErrorCode =
  | "self_cycle"
  | "routing_cycle"
  | "missing_target"
  | "target_not_replenishable"
  | "currency_mismatch";

export interface RoutingValidationError {
  readonly code: RoutingValidationErrorCode;
  readonly sourceInstrumentId: InstrumentId;
  readonly targetInstrumentId: InstrumentId;
  readonly cyclePath?: readonly InstrumentId[];
  readonly message: string;
}

export interface ValidationResult<TError> {
  readonly valid: boolean;
  readonly errors: readonly TError[];
}

export interface RoutingValidationResult extends ValidationResult<RoutingValidationError> {
  readonly cyclicInstrumentIds: ReadonlySet<InstrumentId>;
}

export type RoutingFallbackReason =
  | "self_cycle"
  | "routing_cycle"
  | "missing_target"
  | "target_not_replenishable"
  | "currency_mismatch"
  | "target_dormant"
  | "target_matured";

export type SimulationWarningCode = "routing_fallback_to_withdraw";

export interface SimulationWarning {
  readonly code: SimulationWarningCode;
  readonly date: CalendarDate;
  readonly sourceInstrumentId: InstrumentId;
  readonly targetInstrumentId: InstrumentId;
  readonly reason: RoutingFallbackReason;
  readonly amount: number;
  readonly currency: CurrencyCode;
  readonly message: string;
}

export interface PayoutCheckResult {
  readonly shouldPay: boolean;
  readonly isMaturityPayout: boolean;
}

export interface RoutingGraph {
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly cyclicInstrumentIds: ReadonlySet<InstrumentId>;
}

export interface CapitalizeRoutingResolution {
  readonly outcome: "capitalize";
}

export interface WithdrawRoutingResolution {
  readonly outcome: "withdraw";
}

export interface TransferRoutingResolution {
  readonly outcome: "transfer";
  readonly targetInstrumentId: InstrumentId;
}

export interface WithdrawFallbackRoutingResolution {
  readonly outcome: "withdraw_fallback";
  readonly warning: SimulationWarning;
}

export type ResolvedInterestRouting =
  | CapitalizeRoutingResolution
  | WithdrawRoutingResolution
  | TransferRoutingResolution
  | WithdrawFallbackRoutingResolution;

export interface MinMonthlyBalanceState {
  readonly monthKey: string;
  readonly minBalance: number;
  readonly activeDaysInMonth: number;
}

export interface InstrumentRuntimeState {
  readonly instrument: ProjectionInstrument;
  readonly status: InstrumentLifecycleStatus;
  readonly balance: number;
  readonly unroundedAccrued: number;
  readonly minMonthlyState?: MinMonthlyBalanceState;
}

export interface IntradayHookContext {
  readonly date: CalendarDate;
  readonly phase: IntradayPhase;
  readonly isRollForward: boolean;
  readonly getInstrumentState: (
    id: InstrumentId,
  ) => InstrumentRuntimeState | undefined;
  readonly getAllInstrumentStates: () => readonly InstrumentRuntimeState[];
  // hooks also run during roll-forward; callers guard date >= target.instrument.balanceAnchorDate when needed
  readonly creditBalance: (id: InstrumentId, amount: number) => void;
  readonly debitBalance: (id: InstrumentId, amount: number) => void;
}

export interface IntradayHooks {
  readonly onMaturityTransition?: (
    context: IntradayHookContext,
    maturedInstrumentIds: readonly InstrumentId[],
  ) => void;
  readonly onScheduledCashFlow?: (context: IntradayHookContext) => void;
  readonly onTaxAndExpenseOutflow?: (context: IntradayHookContext) => void;
}

export interface AccrualEngineInput {
  readonly instruments: readonly ProjectionInstrument[];
  readonly calculationAnchorDate: CalendarDate;
  readonly horizonMonths: number;
  readonly hooks?: IntradayHooks;
}

export interface InstrumentSnapshot {
  readonly id: InstrumentId;
  readonly status: InstrumentLifecycleStatus;
  readonly balance: number;
  readonly unroundedAccrued: number;
}

export interface MonthlySnapshot {
  readonly date: CalendarDate;
  readonly instruments: readonly InstrumentSnapshot[];
}

export interface InstrumentFinalState {
  readonly id: InstrumentId;
  readonly status: InstrumentLifecycleStatus;
  readonly balance: number;
  readonly unroundedAccrued: number;
  readonly totalAccrued: number;
  readonly totalPaid: number;
}

export interface ProjectionTotals {
  // unrounded interest accrued inside the projection window (raw cross-instrument sum without fx conversion)
  readonly totalAccrued: number;
  // sum of all rounded payouts emitted (capitalized + routed + withdrawn)
  readonly totalPaid: number;
  // subset of totalPaid transferred to another instrument
  readonly totalRouted: number;
  // subset of totalPaid withdrawn externally (including routing fallbacks)
  readonly totalWithdrawn: number;
}

export interface AccrualEngineResult {
  readonly calculationAnchorDate: CalendarDate;
  readonly endDate: CalendarDate;
  readonly horizonMonths: number;
  readonly instruments: readonly InstrumentFinalState[];
  readonly monthlySnapshots: readonly MonthlySnapshot[];
  readonly payoutEvents: readonly InterestPayoutEvent[];
  readonly totals: ProjectionTotals;
  readonly warnings: readonly SimulationWarning[];
}
