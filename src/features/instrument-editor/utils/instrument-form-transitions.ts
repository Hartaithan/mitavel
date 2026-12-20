import {
  DEFAULT_TERM_MONTHS,
  INSTRUMENT_FIELD_CONFIG,
  INSTRUMENT_FORM_FIELD_NAMES,
  KIND_RESET_FIELD_DEFAULTS,
  MIN_MONTHLY_REQUIRED_PAYOUT_KIND,
  SAVINGS_CREATE_DEFAULTS,
  TERM_DEPOSIT_CREATE_DEFAULTS,
} from "@/features/instrument-editor/constants/instrument-form";
import type {
  InstrumentFormDraft,
  InstrumentFormFieldName,
} from "@/features/instrument-editor/models/instrument-form";
import {
  isFieldActiveInDraft,
  isPlannedFormDraft,
} from "@/features/instrument-editor/utils/instrument-predicates";
import { isDateAfter } from "@/features/portfolio/utils/instrument-predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentKind,
  SavingsAccrualBasis,
} from "@/features/projection-engine/models/instrument";
import {
  addMonths,
  isValidCalendarDate,
} from "@/features/projection-engine/utils/calendar-date";

const DEPENDENT_BRANCH_FIELDS = [
  "payoutDay",
  "routingTargetInstrumentId",
  "maturityTargetInstrumentId",
  "rolloverAmount",
] as const satisfies readonly InstrumentFormFieldName[];

export const resolveMaturityDateAfterStart = (
  startDate: string,
  currentMaturityDate: string,
  fallbackAnchorDate: CalendarDate,
): string => {
  const validStart = isValidCalendarDate(startDate)
    ? startDate
    : fallbackAnchorDate;
  if (isDateAfter(currentMaturityDate, validStart)) {
    return currentMaturityDate;
  }
  return addMonths(validStart, DEFAULT_TERM_MONTHS);
};

export const applyDraftFieldChange = <K extends InstrumentFormFieldName>(
  draft: InstrumentFormDraft,
  field: K,
  value: InstrumentFormDraft[K],
): InstrumentFormDraft => {
  const { appliesTo } = INSTRUMENT_FIELD_CONFIG[field];
  if (appliesTo !== "all" && appliesTo !== draft.kind) return draft;

  const nextDraft: InstrumentFormDraft = { ...draft, [field]: value };
  if (
    nextDraft.kind === "savings_account" &&
    nextDraft.payoutScheduleKind === "at_maturity"
  ) {
    return draft;
  }

  let cleanedDraft: InstrumentFormDraft | undefined;
  for (const dep of DEPENDENT_BRANCH_FIELDS) {
    if (nextDraft[dep] === "" || isFieldActiveInDraft(dep, nextDraft)) continue;
    cleanedDraft = { ...(cleanedDraft ?? nextDraft), [dep]: "" };
  }
  return cleanedDraft ?? nextDraft;
};

type KindResetField = keyof typeof KIND_RESET_FIELD_DEFAULTS;

const isKindResetField = (
  field: InstrumentFormFieldName,
): field is KindResetField => field in KIND_RESET_FIELD_DEFAULTS;

const applyKindResetDefault = <K extends KindResetField>(
  draft: InstrumentFormDraft,
  field: K,
): InstrumentFormDraft => ({
  ...draft,
  [field]: KIND_RESET_FIELD_DEFAULTS[field],
});

const resetKindSpecificFields = (
  draft: InstrumentFormDraft,
  nextKind: InstrumentKind,
): InstrumentFormDraft => {
  let nextDraft = draft;
  for (const field of INSTRUMENT_FORM_FIELD_NAMES) {
    const meta = INSTRUMENT_FIELD_CONFIG[field];
    if (
      meta.resetOnKindChange !== true ||
      meta.appliesTo !== nextKind ||
      !isKindResetField(field)
    ) {
      continue;
    }
    nextDraft = applyKindResetDefault(nextDraft, field);
  }
  return nextDraft;
};

const toSavingsDraft = (
  draft: InstrumentFormDraft,
  isEdit: boolean,
): InstrumentFormDraft => {
  const resetDraft = resetKindSpecificFields(draft, "savings_account");
  if (!isEdit) {
    return {
      ...resetDraft,
      ...SAVINGS_CREATE_DEFAULTS,
      kind: "savings_account",
    };
  }
  const isAtMaturity = resetDraft.payoutScheduleKind === "at_maturity";
  return {
    ...resetDraft,
    kind: "savings_account",
    payoutScheduleKind: isAtMaturity
      ? SAVINGS_CREATE_DEFAULTS.payoutScheduleKind
      : resetDraft.payoutScheduleKind,
    payoutDay: isAtMaturity ? "" : resetDraft.payoutDay,
  };
};

const toTermDepositDraft = (
  draft: InstrumentFormDraft,
  isEdit: boolean,
  calculationAnchorDate: CalendarDate,
): InstrumentFormDraft => {
  const resetDraft = resetKindSpecificFields(draft, "term_deposit");
  const maturityDate = resolveMaturityDateAfterStart(
    draft.startDate,
    resetDraft.maturityDate,
    calculationAnchorDate,
  );
  if (!isEdit) {
    return {
      ...resetDraft,
      ...TERM_DEPOSIT_CREATE_DEFAULTS,
      kind: "term_deposit",
      maturityDate,
    };
  }
  return {
    ...resetDraft,
    kind: "term_deposit",
    maturityDate,
  };
};

export const applyInstrumentKindChange = (
  draft: InstrumentFormDraft,
  isEdit: boolean,
  nextKind: InstrumentKind,
  calculationAnchorDate: CalendarDate,
): InstrumentFormDraft => {
  if (draft.kind === nextKind) return draft;
  if (nextKind === "savings_account") return toSavingsDraft(draft, isEdit);
  return toTermDepositDraft(draft, isEdit, calculationAnchorDate);
};

const updateStartDateDraft = (
  draft: InstrumentFormDraft,
  nextStartDate: CalendarDate,
  nextBalanceAnchorDate: string,
  calculationAnchorDate: CalendarDate,
): InstrumentFormDraft => {
  if (draft.kind === "term_deposit") {
    return {
      ...draft,
      startDate: nextStartDate,
      balanceAnchorDate: nextBalanceAnchorDate,
      maturityDate: resolveMaturityDateAfterStart(
        nextStartDate,
        draft.maturityDate,
        calculationAnchorDate,
      ),
    };
  }
  return {
    ...draft,
    startDate: nextStartDate,
    balanceAnchorDate: nextBalanceAnchorDate,
  };
};

export const applyInstrumentStartDateChange = (
  draft: InstrumentFormDraft,
  nextStartDate: string,
  calculationAnchorDate: CalendarDate,
): InstrumentFormDraft => {
  if (isDateAfter(nextStartDate, calculationAnchorDate)) {
    return updateStartDateDraft(
      draft,
      nextStartDate,
      nextStartDate,
      calculationAnchorDate,
    );
  }

  if (!isValidCalendarDate(nextStartDate)) {
    return { ...draft, startDate: nextStartDate };
  }

  const nextBalanceAnchorDate = isPlannedFormDraft(draft, calculationAnchorDate)
    ? calculationAnchorDate
    : draft.balanceAnchorDate;

  return updateStartDateDraft(
    draft,
    nextStartDate,
    nextBalanceAnchorDate,
    calculationAnchorDate,
  );
};

export const applyAccrualBasisChange = (
  draft: InstrumentFormDraft,
  nextBasis: SavingsAccrualBasis,
): InstrumentFormDraft => {
  if (draft.kind !== "savings_account") return draft;

  if (nextBasis === "min_monthly_balance") {
    return {
      ...draft,
      accrualBasis: "min_monthly_balance",
      payoutScheduleKind: MIN_MONTHLY_REQUIRED_PAYOUT_KIND,
      payoutDay: "",
    };
  }
  return { ...draft, accrualBasis: nextBasis };
};
