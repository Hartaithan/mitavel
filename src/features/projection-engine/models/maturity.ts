import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { InstrumentId } from "@/features/projection-engine/models/instrument";
import type {
  IntradayHooks,
  ValidationResult,
} from "@/features/projection-engine/models/simulation";
import type { CurrencyCode } from "@/models/currency";

export interface RolloverMaturityAction {
  readonly kind: "rollover";
  readonly targetInstrumentId: InstrumentId;
  readonly amount?: number;
}

export interface TransferMaturityAction {
  readonly kind: "transfer";
  readonly targetInstrumentId: InstrumentId;
}

export interface WithdrawMaturityAction {
  readonly kind: "withdraw";
}

export type MaturityAction =
  RolloverMaturityAction | TransferMaturityAction | WithdrawMaturityAction;

export type MaturityActionKind = MaturityAction["kind"];

export type TargetedMaturityActionKind = "rollover" | "transfer";

export type MaturityOutcome =
  "rollover" | "transfer" | "withdraw" | "withdraw_fallback";

export interface MaturityEvent {
  readonly date: CalendarDate;
  readonly sourceInstrumentId: InstrumentId;
  readonly currency: CurrencyCode;
  readonly actionKind: MaturityActionKind;
  readonly outcome: MaturityOutcome;
  // omitted for withdraw; holds the intended target on rollover, transfer, and withdraw_fallback
  readonly targetInstrumentId?: InstrumentId;
  readonly totalPrincipal: number;
  readonly movedAmount: number;
  readonly withdrawnAmount: number;
}

export type MaturityValidationErrorCode =
  | "missing_target"
  | "self_target"
  | "currency_mismatch"
  | "target_not_replenishable"
  | "target_unavailable_on_maturity_date"
  | "rollover_start_date_mismatch";

export interface MaturityValidationError {
  readonly code: MaturityValidationErrorCode;
  readonly sourceInstrumentId: InstrumentId;
  readonly targetInstrumentId: InstrumentId;
  readonly actionKind: TargetedMaturityActionKind;
  readonly message: string;
}

export type MaturityValidationResult =
  ValidationResult<MaturityValidationError>;

export type MaturityFallbackReason =
  | "missing_target"
  | "self_target"
  | "currency_mismatch"
  | "target_not_replenishable"
  | "target_dormant"
  | "target_matured"
  | "target_maturing_same_day"
  | "rollover_start_date_mismatch";

interface MaturityWarningBase {
  readonly date: CalendarDate;
  readonly sourceInstrumentId: InstrumentId;
  readonly currency: CurrencyCode;
  readonly message: string;
}

export interface MaturityFallbackToWithdrawWarning extends MaturityWarningBase {
  readonly code: "maturity_fallback_to_withdraw";
  readonly targetInstrumentId: InstrumentId;
  readonly actionKind: TargetedMaturityActionKind;
  readonly reason: MaturityFallbackReason;
  readonly amount: number;
}

export interface MaturityRolloverAmountClampedWarning extends MaturityWarningBase {
  readonly code: "maturity_rollover_amount_clamped";
  readonly targetInstrumentId: InstrumentId;
  readonly requestedAmount: number;
  readonly appliedAmount: number;
}

export interface MaturedBeforeAnchorWithBalanceWarning extends MaturityWarningBase {
  readonly code: "matured_before_anchor_with_balance";
  readonly balance: number;
}

export type MaturityWarning =
  | MaturityFallbackToWithdrawWarning
  | MaturityRolloverAmountClampedWarning
  | MaturedBeforeAnchorWithBalanceWarning;

export type MaturityWarningCode = MaturityWarning["code"];

export type CurrencyIdleMap = Partial<Record<CurrencyCode, number>>;

export interface PreAnchorMaturedDepositsResult {
  readonly idleByCurrency: CurrencyIdleMap;
  readonly warnings: MaturedBeforeAnchorWithBalanceWarning[];
}

export interface MaturityTransitionHandler {
  readonly onMaturityTransition: NonNullable<
    IntradayHooks["onMaturityTransition"]
  >;
  readonly getEvents: () => readonly MaturityEvent[];
  readonly getWarnings: () => readonly MaturityWarning[];
}
