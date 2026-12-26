import type {
  CashFlowFieldErrorRecorder,
  CashFlowFormDraft,
  CashFlowFormError,
  CashFlowFormFieldErrors,
  CashFlowFormFieldName,
  CashFlowFormState,
  CashFlowFormValidationResult,
  ValidateCashFlowFormParams,
} from "@/features/cash-flow-editor/models/cash-flow-form";
import { isMonthBasedCadence } from "@/features/cash-flow-editor/utils/cash-flow-form";
import {
  parseDecimalInput,
  parsePositiveIntInput,
} from "@/features/form/utils/decimal-input";
import type { CashFlowTargetIssueKind } from "@/features/portfolio/models/portfolio";
import { evaluateCashFlowTarget } from "@/features/portfolio/utils/cash-flow-targets";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowRule,
  CashFlowSchedule,
  RecurringCashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import {
  assertValidCashFlowRules,
  validateCashFlowRules,
} from "@/features/projection-engine/utils/cash-flow-schedule";

type MutableFieldErrors = Partial<
  Record<CashFlowFormFieldName, CashFlowFormError>
>;

interface PhaseOneSuccess {
  readonly ok: true;
  readonly candidate: CashFlowRule;
}

interface PhaseOneFailure {
  readonly ok: false;
  readonly fieldErrors: CashFlowFormFieldErrors;
}

type PhaseOneResult = PhaseOneSuccess | PhaseOneFailure;

// map target evaluation and engine validation codes to inline target field errors
const TARGET_ISSUE_TO_FORM_ERROR: Readonly<
  Record<CashFlowTargetIssueKind, CashFlowFormError>
> = {
  missing_target: { key: "cashFlows.validation.targetNotFound" },
  target_not_replenishable: {
    key: "cashFlows.validation.targetNotReplenishable",
  },
  withdrawal_not_allowed: { key: "cashFlows.validation.withdrawalNotAllowed" },
  target_matured: { key: "cashFlows.validation.targetMatured" },
};

// parse and require a strictly positive finite decimal amount
const parseAmountField = (
  raw: string,
  recordError: CashFlowFieldErrorRecorder,
): number | undefined => {
  const parsed = parseDecimalInput(raw);
  if (!parsed.ok) {
    recordError("amount", {
      key:
        parsed.reason === "empty"
          ? "cashFlows.validation.amountRequired"
          : "cashFlows.validation.amountInvalid",
    });
    return undefined;
  }
  if (parsed.value <= 0) {
    recordError("amount", { key: "cashFlows.validation.amountNonPositive" });
    return undefined;
  }
  return parsed.value;
};

// require a non-empty target instrument id
const parseTargetInstrumentField = (
  raw: string,
  recordError: CashFlowFieldErrorRecorder,
): string | undefined => {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    recordError("targetInstrumentId", {
      key: "cashFlows.validation.targetRequired",
    });
    return undefined;
  }
  return trimmed;
};

// parse optional integer dayOfMonth (1..31) for month-based cadences and omit for weekly/biweekly
const parseOptionalDayOfMonth = (
  draft: CashFlowFormDraft,
  recordError: CashFlowFieldErrorRecorder,
): number | undefined => {
  if (!isMonthBasedCadence(draft.cadence)) return undefined;
  const trimmed = draft.dayOfMonth.trim();
  if (trimmed.length === 0) return undefined;

  const parsed = parsePositiveIntInput(trimmed);
  if (!parsed.ok || parsed.value < 1 || parsed.value > 31) {
    recordError("dayOfMonth", {
      key: "cashFlows.validation.dayOfMonthInvalid",
    });
    return undefined;
  }
  return parsed.value;
};

// parse optional inclusive recurring endDate and enforce endDate >= startDate
const parseOptionalEndDate = (
  raw: string,
  startDate: CalendarDate | undefined,
  recordError: CashFlowFieldErrorRecorder,
): CalendarDate | undefined => {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return undefined;

  if (!isValidCalendarDate(trimmed)) {
    recordError("endDate", { key: "cashFlows.validation.dateInvalid" });
    return undefined;
  }
  if (startDate !== undefined && trimmed < startDate) {
    recordError("endDate", { key: "cashFlows.validation.endDateBeforeStart" });
    return undefined;
  }
  return trimmed;
};

// parse recurring schedule dates, cadence, and optional dayOfMonth into a RecurringCashFlowSchedule
const parseRecurringSchedule = (
  draft: CashFlowFormDraft,
  recordError: CashFlowFieldErrorRecorder,
): RecurringCashFlowSchedule | undefined => {
  const startRaw = draft.startDate.trim();
  let startDate: CalendarDate | undefined;
  if (!isValidCalendarDate(startRaw)) {
    recordError("startDate", { key: "cashFlows.validation.dateInvalid" });
  } else {
    startDate = startRaw;
  }

  const endDate = parseOptionalEndDate(draft.endDate, startDate, recordError);
  const dayOfMonth = parseOptionalDayOfMonth(draft, recordError);

  if (startDate === undefined) return undefined;

  return {
    kind: "recurring",
    cadence: draft.cadence,
    startDate,
    ...(endDate !== undefined ? { endDate } : {}),
    ...(dayOfMonth !== undefined ? { dayOfMonth } : {}),
  };
};

// build either one_off or recurring schedule from the active draft fields
const parseScheduleField = (
  draft: CashFlowFormDraft,
  recordError: CashFlowFieldErrorRecorder,
): CashFlowSchedule | undefined => {
  if (draft.scheduleKind === "one_off") {
    const dateRaw = draft.date.trim();
    if (!isValidCalendarDate(dateRaw)) {
      recordError("date", { key: "cashFlows.validation.dateInvalid" });
      return undefined;
    }
    return { kind: "one_off", date: dateRaw };
  }
  return parseRecurringSchedule(draft, recordError);
};

// phase 1: parse flat draft inputs and assemble a candidate CashFlowRule
const runPhaseOneValidation = (state: CashFlowFormState): PhaseOneResult => {
  const { draft } = state;
  const fieldErrors: MutableFieldErrors = {};
  const recordError: CashFlowFieldErrorRecorder = (field, error) => {
    fieldErrors[field] = error;
  };

  const amount = parseAmountField(draft.amount, recordError);
  const targetInstrumentId = parseTargetInstrumentField(
    draft.targetInstrumentId,
    recordError,
  );
  const schedule = parseScheduleField(draft, recordError);

  if (
    Object.keys(fieldErrors).length > 0 ||
    amount === undefined ||
    targetInstrumentId === undefined ||
    schedule === undefined
  ) {
    return { ok: false, fieldErrors };
  }

  const trimmedName = draft.name.trim();
  const candidate: CashFlowRule = {
    id: state.id,
    ...(trimmedName.length > 0 ? { name: trimmedName } : {}),
    direction: draft.direction,
    targetInstrumentId,
    amount,
    schedule,
  };

  return { ok: true, candidate };
};

// phase 2: verify target existence, direction capability, and pre-anchor maturity against portfolio instruments
const validateTargetAgainstPortfolio = (
  candidate: CashFlowRule,
  instruments: readonly ProjectionInstrument[],
  calculationAnchorDate: CalendarDate,
): CashFlowFormError | undefined => {
  const engineValidation = validateCashFlowRules([candidate], instruments);
  if (!engineValidation.valid) {
    return TARGET_ISSUE_TO_FORM_ERROR[engineValidation.errors[0].code];
  }

  const target = instruments.find(
    (instrument) => instrument.id === candidate.targetInstrumentId,
  );
  const issue = evaluateCashFlowTarget(
    target,
    candidate.direction,
    calculationAnchorDate,
  );
  return issue !== null ? TARGET_ISSUE_TO_FORM_ERROR[issue] : undefined;
};

// validate the cash-flow form in two phases and guard structural invariants via assertValidCashFlowRules
export const validateCashFlowForm = ({
  state,
  snapshot,
}: ValidateCashFlowFormParams): CashFlowFormValidationResult => {
  const phaseOne = runPhaseOneValidation(state);
  if (!phaseOne.ok) {
    return { ok: false, fieldErrors: phaseOne.fieldErrors, formErrors: [] };
  }

  const { candidate } = phaseOne;
  const targetError = validateTargetAgainstPortfolio(
    candidate,
    snapshot.instruments,
    snapshot.calculationAnchorDate,
  );
  if (targetError !== undefined) {
    return {
      ok: false,
      fieldErrors: { targetInstrumentId: targetError },
      formErrors: [],
    };
  }

  try {
    assertValidCashFlowRules([candidate]);
  } catch {
    return {
      ok: false,
      fieldErrors: {},
      formErrors: [{ key: "cashFlows.toast.saveFailed" }],
    };
  }

  return { ok: true, rule: candidate };
};
