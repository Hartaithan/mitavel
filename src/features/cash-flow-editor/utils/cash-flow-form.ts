import type {
  ApplyCashFlowDirectionChangeParams,
  CashFlowDirectionChangeResult,
  CashFlowFormDraft,
  CashFlowFormFieldName,
  CashFlowFormState,
  CreateCashFlowFormStateParams,
} from "@/features/cash-flow-editor/models/cash-flow-form";
import { isInstrumentEligibleForCashFlow } from "@/features/cash-flow-editor/utils/cash-flow-targets";
import {
  formatPlainDecimal,
  parseDecimalInput,
} from "@/features/form/utils/decimal-input";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowCadence,
  CashFlowRule,
  CashFlowRuleId,
} from "@/features/projection-engine/models/cash-flow";

const DEFAULT_CADENCE: CashFlowCadence = "monthly";

// generate a unique cash-flow rule id with crypto.randomUUID fallback
const generateCashFlowRuleId = (): CashFlowRuleId => {
  if (
    typeof globalThis.crypto !== "undefined" &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `cf-${globalThis.crypto.randomUUID()}`;
  }
  return `cf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
};

// check whether cadence supports an optional day-of-month override
export const isMonthBasedCadence = (cadence: CashFlowCadence): boolean =>
  cadence === "monthly" || cadence === "quarterly" || cadence === "annual";

// map an existing cash-flow rule into flat string draft inputs, seeding inactive date fields with anchor date
const createDraftFromRule = (
  rule: CashFlowRule,
  calculationAnchorDate: CalendarDate,
): CashFlowFormDraft => {
  const shared = {
    name: rule.name ?? "",
    direction: rule.direction,
    targetInstrumentId: rule.targetInstrumentId,
    amount: formatPlainDecimal(rule.amount),
  };

  if (rule.schedule.kind === "one_off") {
    return {
      ...shared,
      scheduleKind: "one_off",
      cadence: DEFAULT_CADENCE,
      date: rule.schedule.date,
      startDate: calculationAnchorDate,
      endDate: "",
      dayOfMonth: "",
    };
  }

  return {
    ...shared,
    scheduleKind: "recurring",
    cadence: rule.schedule.cadence,
    date: calculationAnchorDate,
    startDate: rule.schedule.startDate,
    endDate: rule.schedule.endDate ?? "",
    dayOfMonth:
      rule.schedule.dayOfMonth !== undefined
        ? String(rule.schedule.dayOfMonth)
        : "",
  };
};

// build initial form state for editing an existing rule or creating a new recurring monthly contribution
export const createInitialCashFlowFormState = ({
  calculationAnchorDate,
  rule,
  createId,
}: CreateCashFlowFormStateParams): CashFlowFormState => {
  if (rule !== undefined) {
    return {
      id: rule.id,
      isEdit: true,
      draft: createDraftFromRule(rule, calculationAnchorDate),
    };
  }

  const id = createId !== undefined ? createId() : generateCashFlowRuleId();
  return {
    id,
    isEdit: false,
    draft: {
      name: "",
      direction: "contribution",
      targetInstrumentId: "",
      amount: "",
      scheduleKind: "recurring",
      cadence: DEFAULT_CADENCE,
      date: calculationAnchorDate,
      startDate: calculationAnchorDate,
      endDate: "",
      dayOfMonth: "",
    },
  };
};

// determine whether a draft field participates in the currently selected scheduleKind and cadence
export const isCashFlowFieldActiveInDraft = (
  field: CashFlowFormFieldName,
  draft: CashFlowFormDraft,
): boolean => {
  if (field === "date") return draft.scheduleKind === "one_off";
  if (field === "cadence" || field === "startDate" || field === "endDate") {
    return draft.scheduleKind === "recurring";
  }
  if (field === "dayOfMonth") {
    return (
      draft.scheduleKind === "recurring" && isMonthBasedCadence(draft.cadence)
    );
  }
  return true;
};

// compare raw amount strings by parsed numeric value when both inputs are valid decimals
const areAmountsEquivalent = (left: string, right: string): boolean => {
  const leftTrimmed = left.trim();
  const rightTrimmed = right.trim();
  if (leftTrimmed === rightTrimmed) return true;

  const leftParsed = parseDecimalInput(leftTrimmed);
  const rightParsed = parseDecimalInput(rightTrimmed);
  if (leftParsed.ok && rightParsed.ok) {
    return leftParsed.value === rightParsed.value;
  }
  return false;
};

// compare recurring schedule fields active for the current cadence (ignoring dayOfMonth on weekly/biweekly)
const areRecurringActiveFieldsEqual = (
  initial: CashFlowFormDraft,
  current: CashFlowFormDraft,
): boolean => {
  if (initial.cadence !== current.cadence) return false;
  if (initial.startDate.trim() !== current.startDate.trim()) return false;
  if (initial.endDate.trim() !== current.endDate.trim()) return false;
  if (isMonthBasedCadence(current.cadence)) {
    if (initial.dayOfMonth.trim() !== current.dayOfMonth.trim()) return false;
  }
  return true;
};

// compare initial and current drafts using normalized values scoped to active scheduleKind and cadence fields
export const isCashFlowDraftDirty = (
  initial: CashFlowFormDraft,
  current: CashFlowFormDraft,
): boolean => {
  if (initial.direction !== current.direction) return true;
  if (initial.scheduleKind !== current.scheduleKind) return true;
  if (initial.name.trim() !== current.name.trim()) return true;
  if (initial.targetInstrumentId !== current.targetInstrumentId) return true;
  if (!areAmountsEquivalent(initial.amount, current.amount)) return true;

  if (current.scheduleKind === "one_off") {
    return initial.date.trim() !== current.date.trim();
  }
  return !areRecurringActiveFieldsEqual(initial, current);
};

// switch rule direction and clear targetInstrumentId when the current target no longer satisfies the new direction
export const applyCashFlowDirectionChange = ({
  draft,
  nextDirection,
  instruments,
  calculationAnchorDate,
}: ApplyCashFlowDirectionChangeParams): CashFlowDirectionChangeResult => {
  if (draft.direction === nextDirection) {
    return { draft, targetCleared: false };
  }

  if (draft.targetInstrumentId === "") {
    return {
      draft: { ...draft, direction: nextDirection },
      targetCleared: false,
    };
  }

  const currentTarget = instruments.find(
    (instrument) => instrument.id === draft.targetInstrumentId,
  );
  const stillEligible =
    currentTarget !== undefined &&
    isInstrumentEligibleForCashFlow(
      currentTarget,
      nextDirection,
      calculationAnchorDate,
    );

  if (stillEligible) {
    return {
      draft: { ...draft, direction: nextDirection },
      targetCleared: false,
    };
  }

  return {
    draft: {
      ...draft,
      direction: nextDirection,
      targetInstrumentId: "",
    },
    targetCleared: true,
  };
};
