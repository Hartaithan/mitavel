import type { FormError } from "@/features/form/models/form";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowCadence,
  CashFlowDirection,
  CashFlowRule,
  CashFlowRuleId,
  CashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import type { StoreApi } from "zustand/vanilla";

export type CashFlowScheduleKind = CashFlowSchedule["kind"];

export type CashFlowTargetIssueKind =
  | "missing_target"
  | "target_not_replenishable"
  | "withdrawal_not_allowed"
  | "target_matured";

export interface CashFlowFormDraft {
  readonly name: string;
  readonly direction: CashFlowDirection;
  readonly targetInstrumentId: string;
  readonly amount: string;
  readonly scheduleKind: CashFlowScheduleKind;
  readonly cadence: CashFlowCadence;
  readonly date: string;
  readonly startDate: string;
  readonly endDate: string;
  readonly dayOfMonth: string;
}

export type CashFlowFormFieldName = keyof CashFlowFormDraft;

export interface CashFlowFormState {
  readonly id: CashFlowRuleId;
  readonly isEdit: boolean;
  readonly draft: CashFlowFormDraft;
}

export type CashFlowFormError = FormError;

export type CashFlowFormFieldErrors = Partial<
  Readonly<Record<CashFlowFormFieldName, CashFlowFormError>>
>;

export type CashFlowFieldErrorRecorder = (
  field: CashFlowFormFieldName,
  error: CashFlowFormError,
) => void;

export interface CashFlowFormValidationSuccess {
  readonly ok: true;
  readonly rule: CashFlowRule;
}

export interface CashFlowFormValidationFailure {
  readonly ok: false;
  readonly fieldErrors: CashFlowFormFieldErrors;
  readonly formErrors: readonly CashFlowFormError[];
}

export type CashFlowFormValidationResult =
  CashFlowFormValidationSuccess | CashFlowFormValidationFailure;

export interface CreateCashFlowFormStateParams {
  readonly calculationAnchorDate: CalendarDate;
  readonly rule?: CashFlowRule;
  readonly createId?: () => CashFlowRuleId;
}

export interface GetEligibleCashFlowTargetsParams {
  readonly instruments: readonly ProjectionInstrument[];
  readonly direction: CashFlowDirection;
  readonly calculationAnchorDate: CalendarDate;
}

export interface ApplyCashFlowDirectionChangeParams {
  readonly draft: CashFlowFormDraft;
  readonly nextDirection: CashFlowDirection;
  readonly instruments: readonly ProjectionInstrument[];
  readonly calculationAnchorDate: CalendarDate;
}

export interface CashFlowDirectionChangeResult {
  readonly draft: CashFlowFormDraft;
  readonly targetCleared: boolean;
}

export interface ValidateCashFlowFormParams {
  readonly state: CashFlowFormState;
  readonly snapshot: PortfolioSnapshot;
}

export type CashFlowFormActiveDialog = "none" | "delete" | "discard";

export type CashFlowRequestCloseOutcome =
  "dismissed_dialog" | "prompted_discard" | "closed";

export interface CreateCashFlowFormStoreParams {
  readonly initialState: CashFlowFormState;
  readonly calculationAnchorDate: CalendarDate;
  readonly onClose: () => void;
}

export interface CashFlowFormStoreState {
  readonly id: CashFlowRuleId;
  readonly isEdit: boolean;
  readonly initialDraft: CashFlowFormDraft;
  readonly draft: CashFlowFormDraft;
  readonly fieldErrors: CashFlowFormFieldErrors;
  readonly formErrors: readonly CashFlowFormError[];
  readonly targetClearedOnDirectionChange: boolean;
  readonly activeDialog: CashFlowFormActiveDialog;
}

export interface CashFlowFormStoreActions {
  readonly setField: <K extends CashFlowFormFieldName>(
    field: K,
    value: CashFlowFormDraft[K],
  ) => void;
  readonly changeDirection: (
    nextDirection: CashFlowDirection,
    instruments: readonly ProjectionInstrument[],
  ) => void;
  readonly changeScheduleKind: (nextKind: CashFlowScheduleKind) => void;
  readonly changeCadence: (nextCadence: CashFlowCadence) => void;
  readonly clearEndDate: () => void;
  readonly setActiveDialog: (dialog: CashFlowFormActiveDialog) => void;
  readonly requestClose: () => CashFlowRequestCloseOutcome;
  readonly confirmDiscard: () => void;
  readonly submit: (
    snapshot: PortfolioSnapshot,
  ) => CashFlowFormValidationResult;
}

export type CashFlowFormStore = CashFlowFormStoreState &
  CashFlowFormStoreActions;

export type CashFlowFormStoreApi = StoreApi<CashFlowFormStore>;
