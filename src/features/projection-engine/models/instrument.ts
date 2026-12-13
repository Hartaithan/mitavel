import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { MaturityAction } from "@/features/projection-engine/models/maturity";
import type { CurrencyCode } from "@/models/currency";

export type InstrumentId = string;

export type InstrumentKind = "term_deposit" | "savings_account";

export interface InstrumentCapabilities {
  readonly replenishable: boolean;
  readonly partialWithdrawalAllowed: boolean;
}

export interface FirstDayOfMonthPayoutSchedule {
  readonly kind: "first_day_of_month";
}

export interface LastDayOfMonthPayoutSchedule {
  readonly kind: "last_day_of_month";
}

export interface DayOfMonthPayoutSchedule {
  readonly kind: "day_of_month";
  readonly day: number;
}

export interface AtMaturityPayoutSchedule {
  readonly kind: "at_maturity";
}

export type PeriodicPayoutSchedule =
  | FirstDayOfMonthPayoutSchedule
  | LastDayOfMonthPayoutSchedule
  | DayOfMonthPayoutSchedule;

export type TermDepositPayoutSchedule =
  PeriodicPayoutSchedule | AtMaturityPayoutSchedule;

export type SavingsPayoutSchedule = PeriodicPayoutSchedule;

export type PayoutSchedule = TermDepositPayoutSchedule;

export type SavingsAccrualBasis = "daily_balance" | "min_monthly_balance";

export interface CapitalizeInterestRouting {
  readonly kind: "capitalize";
}

export interface TransferInterestRouting {
  readonly kind: "transfer";
  readonly targetInstrumentId: InstrumentId;
}

export interface WithdrawInterestRouting {
  readonly kind: "withdraw";
}

export type InterestRouting =
  CapitalizeInterestRouting | TransferInterestRouting | WithdrawInterestRouting;

export interface BaseInstrument {
  readonly id: InstrumentId;
  readonly name?: string;
  readonly currency: CurrencyCode;
  readonly balance: number;
  // decimal ratio where 0.125 represents 12.5% annual rate
  readonly annualRate: number;
  readonly startDate: CalendarDate;
  readonly balanceAnchorDate: CalendarDate;
  readonly capabilities: InstrumentCapabilities;
  readonly interestRouting: InterestRouting;
}

export interface TermDepositInstrument extends BaseInstrument {
  readonly kind: "term_deposit";
  readonly maturityDate: CalendarDate;
  readonly payoutSchedule: TermDepositPayoutSchedule;
  readonly maturityAction?: MaturityAction;
}

export interface SavingsAccountInstrument extends BaseInstrument {
  readonly kind: "savings_account";
  readonly accrualBasis: SavingsAccrualBasis;
  readonly payoutSchedule: SavingsPayoutSchedule;
}

export type ProjectionInstrument =
  TermDepositInstrument | SavingsAccountInstrument;
