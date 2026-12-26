import type {
  FormError,
  FormMessageParams,
  FieldValidationResult as SharedFieldValidationResult,
  NumberParseResult as SharedNumberParseResult,
} from "@/features/form/models/form";
import type { SelectOptionCollection } from "@/features/form/models/select";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  InstrumentKind,
  InterestRouting,
  PayoutSchedule,
  ProjectionInstrument,
  SavingsAccrualBasis,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type { MaturityActionKind } from "@/features/projection-engine/models/maturity";
import type { CurrencyCode } from "@/models/currency";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import type { StoreApi } from "zustand/vanilla";

export type NumberParseResult = SharedNumberParseResult;

export type FieldValidationResult<T> = SharedFieldValidationResult<T>;

export interface InstrumentFormDraft {
  readonly kind: InstrumentKind;
  readonly name: string;
  readonly currency: CurrencyCode;
  readonly balance: string;
  readonly annualRate: string;
  readonly startDate: string;
  readonly balanceAnchorDate: string;
  readonly maturityDate: string;
  readonly payoutScheduleKind: PayoutSchedule["kind"];
  readonly payoutDay: string;
  readonly accrualBasis: SavingsAccrualBasis;
  readonly interestRoutingKind: InterestRouting["kind"];
  readonly routingTargetInstrumentId: string;
  readonly maturityActionKind: MaturityActionKind;
  readonly maturityTargetInstrumentId: string;
  readonly rolloverAmount: string;
  readonly replenishable: boolean;
  readonly partialWithdrawalAllowed: boolean;
}

export type InstrumentFormFieldName = Exclude<
  keyof InstrumentFormDraft,
  "kind"
>;

export type RulesSummaryDraftSlice = Pick<
  InstrumentFormDraft,
  | "kind"
  | "payoutScheduleKind"
  | "payoutDay"
  | "accrualBasis"
  | "interestRoutingKind"
  | "routingTargetInstrumentId"
  | "replenishable"
>;

export type InstrumentFieldAppliesTo = "all" | InstrumentKind;

export type InstrumentFieldLayer = 1 | 2;

export interface InstrumentFieldMeta {
  readonly layer: InstrumentFieldLayer;
  readonly appliesTo: InstrumentFieldAppliesTo;
  readonly clearsErrors: readonly InstrumentFormFieldName[];
  readonly resetOnKindChange?: boolean;
}

export interface InstrumentFormState {
  readonly id: InstrumentId;
  readonly isEdit: boolean;
  readonly draft: InstrumentFormDraft;
}

export type InstrumentFormMessageParams = FormMessageParams;

export type InstrumentFormError = FormError;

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

export type InstrumentFormActiveDialog = "none" | "delete" | "discard";

export type RequestCloseOutcome =
  "dismissed_dialog" | "prompted_discard" | "closed";

export interface CreateInstrumentFormStoreParams {
  readonly initialState: InstrumentFormState;
  readonly calculationAnchorDate: CalendarDate;
  readonly onClose: () => void;
}

export interface InstrumentFormStoreState {
  readonly id: InstrumentId;
  readonly isEdit: boolean;
  readonly initialDraft: InstrumentFormDraft;
  readonly draft: InstrumentFormDraft;
  readonly fieldErrors: InstrumentFormFieldErrors;
  readonly formErrors: readonly InstrumentFormError[];
  readonly rulesExpanded: boolean;
  readonly activeDialog: InstrumentFormActiveDialog;
}

export interface InstrumentFormStoreActions {
  readonly setField: <K extends InstrumentFormFieldName>(
    field: K,
    value: InstrumentFormDraft[K],
  ) => void;
  readonly changeKind: (nextKind: InstrumentKind) => void;
  readonly changeStartDate: (nextStartDate: string) => void;
  readonly changeAccrualBasis: (nextBasis: SavingsAccrualBasis) => void;
  readonly setRulesExpanded: (expanded: boolean) => void;
  readonly setActiveDialog: (dialog: InstrumentFormActiveDialog) => void;
  readonly requestClose: () => RequestCloseOutcome;
  readonly confirmDiscard: () => void;
  readonly submit: (
    snapshot: PortfolioSnapshot,
  ) => InstrumentFormValidationResult;
}

export type InstrumentFormStore = InstrumentFormStoreState &
  InstrumentFormStoreActions;

export type InstrumentFormStoreApi = StoreApi<InstrumentFormStore>;

export interface InstrumentFormDisplay {
  readonly buildCurrencyOptions: () => SelectOptionCollection<CurrencyCode>;
  readonly buildTargetInstrumentOptions: (
    instruments: readonly ProjectionInstrument[],
  ) => SelectOptionCollection<InstrumentId>;
  readonly buildRulesSummary: (
    draft: RulesSummaryDraftSlice,
    instruments: readonly ProjectionInstrument[],
  ) => string;
}
