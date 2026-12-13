import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { InstrumentId } from "@/features/projection-engine/models/instrument";
import type {
  IntradayHooks,
  ValidationResult,
} from "@/features/projection-engine/models/simulation";
import type { CurrencyCode } from "@/models/currency";

export type CashFlowRuleId = string;

export type CashFlowDirection = "contribution" | "withdrawal";

export type CashFlowCadence =
  "weekly" | "biweekly" | "monthly" | "quarterly" | "annual";

export interface OneOffCashFlowSchedule {
  readonly kind: "one_off";
  readonly date: CalendarDate;
}

export interface RecurringCashFlowSchedule {
  readonly kind: "recurring";
  readonly cadence: CashFlowCadence;
  readonly startDate: CalendarDate;
  readonly endDate?: CalendarDate;
  readonly dayOfMonth?: number;
}

export type CashFlowSchedule =
  OneOffCashFlowSchedule | RecurringCashFlowSchedule;

export interface CashFlowRule {
  readonly id: CashFlowRuleId;
  readonly name?: string;
  readonly direction: CashFlowDirection;
  readonly targetInstrumentId: InstrumentId;
  readonly amount: number;
  readonly schedule: CashFlowSchedule;
}

export type CashFlowValidationErrorCode =
  "missing_target" | "target_not_replenishable" | "withdrawal_not_allowed";

export interface CashFlowValidationError {
  readonly code: CashFlowValidationErrorCode;
  readonly ruleId: CashFlowRuleId;
  readonly targetInstrumentId: InstrumentId;
  readonly direction: CashFlowDirection;
  readonly message: string;
}

export type CashFlowValidationResult =
  ValidationResult<CashFlowValidationError>;

export interface CashFlowEvent {
  readonly date: CalendarDate;
  readonly ruleId: CashFlowRuleId;
  readonly targetInstrumentId: InstrumentId;
  readonly direction: CashFlowDirection;
  readonly currency: CurrencyCode;
  readonly requestedAmount: number;
  readonly appliedAmount: number;
}

export type CashFlowSkipReason =
  CashFlowValidationErrorCode | "target_dormant" | "target_matured";

interface CashFlowWarningBase {
  readonly date: CalendarDate;
  readonly ruleId: CashFlowRuleId;
  readonly targetInstrumentId: InstrumentId;
  readonly message: string;
}

export interface CashFlowSkippedWarning extends CashFlowWarningBase {
  readonly code: "cash_flow_skipped";
  readonly direction: CashFlowDirection;
  readonly reason: CashFlowSkipReason;
  readonly amount: number;
  readonly currency?: CurrencyCode;
}

export interface CashFlowInsufficientBalanceWarning extends CashFlowWarningBase {
  readonly code: "cash_flow_insufficient_balance";
  readonly requestedAmount: number;
  readonly appliedAmount: number;
  readonly currency: CurrencyCode;
}

export type CashFlowWarning =
  CashFlowSkippedWarning | CashFlowInsufficientBalanceWarning;

export type CashFlowWarningCode = CashFlowWarning["code"];

export interface CashFlowScheduleHandler {
  readonly onScheduledCashFlow: NonNullable<
    IntradayHooks["onScheduledCashFlow"]
  >;
  readonly getEvents: () => readonly CashFlowEvent[];
  readonly getWarnings: () => readonly CashFlowWarning[];
}
