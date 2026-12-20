import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  InterestRouting,
  ProjectionInstrument,
  SavingsAccrualBasis,
  SavingsPayoutSchedule,
  TermDepositInstrument,
  TermDepositPayoutSchedule,
} from "@/features/projection-engine/models/instrument";
import type { MaturityActionKind } from "@/features/projection-engine/models/maturity";
import type { TranslationKey } from "@/i18n/types";
import type { CurrencyCode } from "@/models/currency";

export interface NumberParseSuccess {
  readonly ok: true;
  readonly value: number;
}

export type NumberParseFailureReason = "empty" | "invalid";

export interface NumberParseFailure {
  readonly ok: false;
  readonly reason: NumberParseFailureReason;
}

export type NumberParseResult = NumberParseSuccess | NumberParseFailure;

export interface FieldValidationSuccess<T> {
  readonly ok: true;
  readonly value: T;
}

export interface FieldValidationFailure {
  readonly ok: false;
  readonly error: InstrumentFormError;
}

export type FieldValidationResult<T> =
  FieldValidationSuccess<T> | FieldValidationFailure;

export type InstrumentFormFieldName =
  | "name"
  | "currency"
  | "balance"
  | "annualRate"
  | "startDate"
  | "balanceAnchorDate"
  | "maturityDate"
  | "payoutScheduleKind"
  | "payoutDay"
  | "accrualBasis"
  | "interestRoutingKind"
  | "routingTargetInstrumentId"
  | "maturityActionKind"
  | "maturityTargetInstrumentId"
  | "rolloverAmount"
  | "replenishable"
  | "partialWithdrawalAllowed";

export interface InstrumentFormCoreFields {
  readonly name: string;
  readonly currency: CurrencyCode;
  readonly balance: string;
  readonly annualRate: string;
  readonly startDate: string;
  readonly balanceAnchorDate: string;
}

export interface TermDepositPayoutFormFields {
  readonly kind: TermDepositPayoutSchedule["kind"];
  readonly day: string;
}

export interface SavingsPayoutFormFields {
  readonly kind: SavingsPayoutSchedule["kind"];
  readonly day: string;
}

export interface InstrumentFormRoutingFields {
  readonly kind: InterestRouting["kind"];
  readonly targetInstrumentId: string;
}

export interface InstrumentFormCapabilities {
  readonly replenishable: boolean;
  readonly partialWithdrawalAllowed: boolean;
}

export interface TermDepositSpecificFormFields {
  readonly maturityDate: string;
  readonly maturityActionKind: MaturityActionKind;
  readonly maturityTargetInstrumentId: string;
  readonly rolloverAmount: string;
}

export interface SavingsSpecificFormFields {
  readonly accrualBasis: SavingsAccrualBasis;
}

export interface BaseInstrumentFormValues {
  readonly core: InstrumentFormCoreFields;
  readonly routing: InstrumentFormRoutingFields;
  readonly capabilities: InstrumentFormCapabilities;
}

export interface TermDepositFormValues extends BaseInstrumentFormValues {
  readonly kind: "term_deposit";
  readonly payout: TermDepositPayoutFormFields;
  readonly deposit: TermDepositSpecificFormFields;
}

export interface SavingsAccountFormValues extends BaseInstrumentFormValues {
  readonly kind: "savings_account";
  readonly payout: SavingsPayoutFormFields;
  readonly savings: SavingsSpecificFormFields;
}

export type InstrumentFormValues =
  TermDepositFormValues | SavingsAccountFormValues;

export interface InstrumentFormState {
  readonly id: InstrumentId;
  readonly isEdit: boolean;
  readonly values: InstrumentFormValues;
}

export type InstrumentFormMessageParams = Readonly<
  Record<string, string | number>
>;

export interface InstrumentFormError {
  readonly key: TranslationKey;
  readonly params?: InstrumentFormMessageParams;
}

export type InstrumentFormFieldErrors = Partial<
  Readonly<Record<InstrumentFormFieldName, InstrumentFormError>>
>;

export type FieldErrorRecorder = (
  field: InstrumentFormFieldName,
  error: InstrumentFormError,
) => void;

export interface InstrumentFormValidationSuccess {
  readonly ok: true;
  readonly instrument: ProjectionInstrument;
}

export interface InstrumentFormValidationFailure {
  readonly ok: false;
  readonly fieldErrors: InstrumentFormFieldErrors;
  readonly formErrors: readonly InstrumentFormError[];
}

export type InstrumentFormValidationResult =
  InstrumentFormValidationSuccess | InstrumentFormValidationFailure;

export interface InstrumentReferenceSummary {
  readonly hasReferences: boolean;
  readonly routingSources: readonly ProjectionInstrument[];
  readonly maturitySources: readonly TermDepositInstrument[];
  readonly cashFlowRules: readonly CashFlowRule[];
}

export interface CreateInstrumentFormStateParams {
  readonly calculationAnchorDate: CalendarDate;
  readonly displayCurrency?: CurrencyCode;
  readonly instrument?: ProjectionInstrument;
  readonly createId?: () => InstrumentId;
}

export interface GetCompatibleRoutingTargetsParams {
  readonly instruments: readonly ProjectionInstrument[];
  readonly currentId: InstrumentId;
  readonly currency: CurrencyCode;
}

export interface GetCompatibleMaturityTargetsParams {
  readonly instruments: readonly ProjectionInstrument[];
  readonly currentId: InstrumentId;
  readonly currency: CurrencyCode;
  readonly maturityDate: string;
}
