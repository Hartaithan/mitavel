import type {
  CalendarDate,
  CalendarDateParts,
} from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowCadence,
  CashFlowDirection,
  CashFlowEvent,
  CashFlowRule,
  CashFlowRuleId,
  CashFlowSchedule,
  CashFlowScheduleHandler,
  CashFlowSkipReason,
  CashFlowValidationError,
  CashFlowValidationResult,
  CashFlowWarning,
  RecurringCashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  InstrumentLifecycleStatus,
  InstrumentRuntimeState,
  IntradayHookContext,
} from "@/features/projection-engine/models/simulation";
import {
  assertCalendarDate,
  daysInMonth,
  diffDays,
  parseCalendarDate,
} from "@/features/projection-engine/utils/calendar-date";
import { compareIds, indexById, sortById } from "@/utils/collection";
import { roundToCurrencyMinorUnits } from "@/utils/currency";
import {
  isNonEmptyString,
  isPlainObject,
  isPositiveFiniteNumber,
} from "@/utils/guards";

type MonthCadence = "monthly" | "quarterly" | "annual";

const CADENCE_MONTH_STEPS: Readonly<Record<MonthCadence, number>> = {
  monthly: 1,
  quarterly: 3,
  annual: 12,
};

const EMPTY_RULES: readonly CashFlowRule[] = [];

// sort rules with contributions before withdrawals and lexical id order within each direction
const compareRulesForExecution = (
  left: CashFlowRule,
  right: CashFlowRule,
): number => {
  if (left.direction !== right.direction) {
    return left.direction === "contribution" ? -1 : 1;
  }
  return compareIds(left.id, right.id);
};

// check whether value is a supported cash flow direction
const isCashFlowDirection = (value: unknown): value is CashFlowDirection =>
  value === "contribution" || value === "withdrawal";

// check whether value is a supported recurring cash flow cadence
const isCashFlowCadence = (value: unknown): value is CashFlowCadence =>
  value === "weekly" ||
  value === "biweekly" ||
  value === "monthly" ||
  value === "quarterly" ||
  value === "annual";

// check whether cadence uses month-based stepping
const isMonthCadence = (cadence: CashFlowCadence): cadence is MonthCadence =>
  cadence === "monthly" || cadence === "quarterly" || cadence === "annual";

// convert calendar parts into zero-based month index
const toTotalMonths = (parts: CalendarDateParts): number =>
  parts.year * 12 + (parts.month - 1);

// validate runtime shape of a recurring cash flow schedule
const assertValidRecurringSchedule = (
  schedule: Record<string, unknown>,
  ruleId: CashFlowRuleId,
): void => {
  if (!isCashFlowCadence(schedule.cadence)) {
    throw new RangeError(
      `Invalid schedule cadence for cash-flow rule "${ruleId}": ${String(schedule.cadence)}.`,
    );
  }

  const startDate = assertCalendarDate(
    schedule.startDate,
    `schedule.startDate for cash-flow rule "${ruleId}"`,
  );

  if (schedule.endDate !== undefined) {
    const endDate = assertCalendarDate(
      schedule.endDate,
      `schedule.endDate for cash-flow rule "${ruleId}"`,
    );
    if (endDate < startDate) {
      throw new RangeError(
        `Invalid schedule for cash-flow rule "${ruleId}": endDate (${endDate}) must be >= startDate (${startDate}).`,
      );
    }
  }

  if (schedule.dayOfMonth === undefined) return;

  if (schedule.cadence === "weekly" || schedule.cadence === "biweekly") {
    throw new RangeError(
      `Invalid schedule for cash-flow rule "${ruleId}": dayOfMonth is not supported for ${schedule.cadence} cadence.`,
    );
  }

  const dayOfMonth = schedule.dayOfMonth;
  if (
    typeof dayOfMonth !== "number" ||
    !Number.isSafeInteger(dayOfMonth) ||
    dayOfMonth < 1 ||
    dayOfMonth > 31
  ) {
    throw new RangeError(
      `Invalid schedule dayOfMonth for cash-flow rule "${ruleId}": ${String(dayOfMonth)}. Must be an integer in 1..31.`,
    );
  }
};

// validate runtime shape of a cash flow rule schedule
const assertValidCashFlowSchedule = (
  schedule: unknown,
  ruleId: CashFlowRuleId,
): void => {
  if (!isPlainObject(schedule)) {
    throw new RangeError(
      `Invalid schedule for cash-flow rule "${ruleId}": expected a plain object.`,
    );
  }

  if (schedule.kind === "one_off") {
    assertCalendarDate(
      schedule.date,
      `schedule.date for cash-flow rule "${ruleId}"`,
    );
    return;
  }

  if (schedule.kind === "recurring") {
    assertValidRecurringSchedule(schedule, ruleId);
    return;
  }

  throw new RangeError(
    `Invalid schedule kind for cash-flow rule "${ruleId}": ${String(schedule.kind)}.`,
  );
};

// validate runtime shape of cash-flow rules and throw RangeError on structural issues
export const assertValidCashFlowRules = (
  rules: readonly CashFlowRule[],
): void => {
  if (!Array.isArray(rules)) {
    throw new RangeError("Cash-flow rules must be an array.");
  }

  const seenIds = new Set<string>();

  for (const rawRule of rules) {
    if (!isPlainObject(rawRule)) {
      throw new RangeError("Each cash-flow rule must be a plain object.");
    }

    if (!isNonEmptyString(rawRule.id)) {
      throw new RangeError(
        `Invalid cash-flow rule id: ${String(rawRule.id)}. Must be a non-empty string.`,
      );
    }

    const ruleId = rawRule.id;
    if (seenIds.has(ruleId)) {
      throw new RangeError(`Duplicate cash-flow rule id: "${ruleId}".`);
    }
    seenIds.add(ruleId);

    if (!isCashFlowDirection(rawRule.direction)) {
      throw new RangeError(
        `Invalid direction for cash-flow rule "${ruleId}": ${String(rawRule.direction)}.`,
      );
    }

    if (!isNonEmptyString(rawRule.targetInstrumentId)) {
      throw new RangeError(
        `Cash-flow rule "${ruleId}" must specify a non-empty targetInstrumentId.`,
      );
    }

    if (!isPositiveFiniteNumber(rawRule.amount)) {
      throw new RangeError(
        `Invalid amount for cash-flow rule "${ruleId}": ${String(rawRule.amount)}. Must be a finite number > 0.`,
      );
    }

    assertValidCashFlowSchedule(rawRule.schedule, ruleId);
  }
};

interface ValidateSingleRuleParams {
  readonly rule: CashFlowRule;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly errors: CashFlowValidationError[];
}

// validate static target existence and capability flags for a single rule
const validateSingleCashFlowRule = ({
  rule,
  instrumentsById,
  errors,
}: ValidateSingleRuleParams): void => {
  const target = instrumentsById.get(rule.targetInstrumentId);
  if (target === undefined) {
    errors.push({
      code: "missing_target",
      ruleId: rule.id,
      targetInstrumentId: rule.targetInstrumentId,
      direction: rule.direction,
      message: `Cash-flow rule "${rule.id}" targets missing instrument "${rule.targetInstrumentId}".`,
    });
    return;
  }

  if (rule.direction === "contribution" && !target.capabilities.replenishable) {
    errors.push({
      code: "target_not_replenishable",
      ruleId: rule.id,
      targetInstrumentId: target.id,
      direction: rule.direction,
      message: `Cash-flow contribution rule "${rule.id}" targets non-replenishable instrument "${target.id}".`,
    });
    return;
  }

  if (
    rule.direction === "withdrawal" &&
    !target.capabilities.partialWithdrawalAllowed
  ) {
    errors.push({
      code: "withdrawal_not_allowed",
      ruleId: rule.id,
      targetInstrumentId: target.id,
      direction: rule.direction,
      message: `Cash-flow withdrawal rule "${rule.id}" targets instrument "${target.id}" without partial withdrawal support.`,
    });
  }
};

// validate static cash-flow rule constraints against instruments in deterministic lexical id order
export const validateCashFlowRules = (
  rules: readonly CashFlowRule[],
  instruments: readonly ProjectionInstrument[],
): CashFlowValidationResult => {
  const sortedRules = sortById(rules);
  const instrumentsById = indexById(instruments);
  const errors: CashFlowValidationError[] = [];

  for (const rule of sortedRules) {
    validateSingleCashFlowRule({ rule, instrumentsById, errors });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

interface MatchesMonthCadenceParams {
  readonly startTotalMonths: number;
  readonly dateParts: CalendarDateParts;
  readonly dateTotalMonths: number;
  readonly stepMonths: number;
  readonly effectiveDayOfMonth: number;
  readonly daysInCurrentMonth: number;
}

// evaluate month-stepped cadence match with month-end clamping
const matchesMonthCadence = ({
  startTotalMonths,
  dateParts,
  dateTotalMonths,
  stepMonths,
  effectiveDayOfMonth,
  daysInCurrentMonth,
}: MatchesMonthCadenceParams): boolean => {
  const monthDiff = dateTotalMonths - startTotalMonths;
  if (monthDiff < 0 || monthDiff % stepMonths !== 0) return false;
  return dateParts.day === Math.min(effectiveDayOfMonth, daysInCurrentMonth);
};

// check whether a cash-flow schedule triggers on the given calendar date
export const matchesCashFlowSchedule = (
  schedule: CashFlowSchedule,
  date: CalendarDate,
): boolean => {
  if (schedule.kind === "one_off") {
    return date === schedule.date;
  }

  if (date < schedule.startDate) return false;
  if (schedule.endDate !== undefined && date > schedule.endDate) return false;

  if (schedule.cadence === "weekly") {
    return diffDays(schedule.startDate, date) % 7 === 0;
  }

  if (schedule.cadence === "biweekly") {
    return diffDays(schedule.startDate, date) % 14 === 0;
  }

  const startParts = parseCalendarDate(schedule.startDate);
  const dateParts = parseCalendarDate(date);
  const effectiveDayOfMonth = schedule.dayOfMonth ?? startParts.day;

  return matchesMonthCadence({
    startTotalMonths: toTotalMonths(startParts),
    dateParts,
    dateTotalMonths: toTotalMonths(dateParts),
    stepMonths: CADENCE_MONTH_STEPS[schedule.cadence],
    effectiveDayOfMonth,
    daysInCurrentMonth: daysInMonth(dateParts.year, dateParts.month),
  });
};

interface IndexedDayRecurringRule {
  readonly kind: "day";
  readonly rule: CashFlowRule;
  readonly startDate: CalendarDate;
  readonly endDate?: CalendarDate;
  readonly stepDays: 7 | 14;
}

interface IndexedMonthRecurringRule {
  readonly kind: "month";
  readonly rule: CashFlowRule;
  readonly startDate: CalendarDate;
  readonly endDate?: CalendarDate;
  readonly startTotalMonths: number;
  readonly stepMonths: number;
  readonly effectiveDayOfMonth: number;
}

type IndexedRecurringRule = IndexedDayRecurringRule | IndexedMonthRecurringRule;

interface IndexedCashFlowSchedule {
  readonly oneOffByDate: ReadonlyMap<CalendarDate, readonly CashFlowRule[]>;
  readonly recurringRules: readonly IndexedRecurringRule[];
}

// build pre-parsed recurring entry from a recurring cash-flow rule
const indexRecurringRule = (
  rule: CashFlowRule,
  schedule: RecurringCashFlowSchedule,
): IndexedRecurringRule => {
  if (!isMonthCadence(schedule.cadence)) {
    return {
      kind: "day",
      rule,
      startDate: schedule.startDate,
      endDate: schedule.endDate,
      stepDays: schedule.cadence === "weekly" ? 7 : 14,
    };
  }

  const startParts = parseCalendarDate(schedule.startDate);
  return {
    kind: "month",
    rule,
    startDate: schedule.startDate,
    endDate: schedule.endDate,
    startTotalMonths: toTotalMonths(startParts),
    stepMonths: CADENCE_MONTH_STEPS[schedule.cadence],
    effectiveDayOfMonth: schedule.dayOfMonth ?? startParts.day,
  };
};

// pre-index rules in deterministic execution order for daily hook lookups
const indexCashFlowRules = (
  rules: readonly CashFlowRule[],
): IndexedCashFlowSchedule => {
  const sortedRules = [...rules].sort(compareRulesForExecution);
  const oneOffByDate = new Map<CalendarDate, CashFlowRule[]>();
  const recurringRules: IndexedRecurringRule[] = [];

  for (const rule of sortedRules) {
    if (rule.schedule.kind === "one_off") {
      const existing = oneOffByDate.get(rule.schedule.date);
      if (existing !== undefined) {
        existing.push(rule);
      } else {
        oneOffByDate.set(rule.schedule.date, [rule]);
      }
      continue;
    }

    recurringRules.push(indexRecurringRule(rule, rule.schedule));
  }

  return { oneOffByDate, recurringRules };
};

interface CachedDateMetrics {
  readonly parts: CalendarDateParts;
  readonly totalMonths: number;
  readonly daysInCurrentMonth: number;
}

// collect matching recurring rules for a given date in pre-sorted execution order
const collectMatchingRecurringRules = (
  recurringRules: readonly IndexedRecurringRule[],
  date: CalendarDate,
): readonly CashFlowRule[] => {
  if (recurringRules.length === 0) return EMPTY_RULES;

  const matched: CashFlowRule[] = [];
  let cachedDate: CachedDateMetrics | undefined;

  for (const entry of recurringRules) {
    if (date < entry.startDate) continue;
    if (entry.endDate !== undefined && date > entry.endDate) continue;

    if (entry.kind === "day") {
      if (diffDays(entry.startDate, date) % entry.stepDays === 0) {
        matched.push(entry.rule);
      }
      continue;
    }

    if (cachedDate === undefined) {
      const parts = parseCalendarDate(date);
      cachedDate = {
        parts,
        totalMonths: toTotalMonths(parts),
        daysInCurrentMonth: daysInMonth(parts.year, parts.month),
      };
    }

    if (
      matchesMonthCadence({
        startTotalMonths: entry.startTotalMonths,
        dateParts: cachedDate.parts,
        dateTotalMonths: cachedDate.totalMonths,
        stepMonths: entry.stepMonths,
        effectiveDayOfMonth: entry.effectiveDayOfMonth,
        daysInCurrentMonth: cachedDate.daysInCurrentMonth,
      })
    ) {
      matched.push(entry.rule);
    }
  }

  return matched;
};

// collect all rules matching date in deterministic direction and lexical id order
const collectMatchedRulesForDate = (
  indexed: IndexedCashFlowSchedule,
  date: CalendarDate,
): readonly CashFlowRule[] => {
  const oneOffMatches = indexed.oneOffByDate.get(date) ?? EMPTY_RULES;
  const recurringMatches = collectMatchingRecurringRules(
    indexed.recurringRules,
    date,
  );

  if (oneOffMatches.length === 0) return recurringMatches;
  if (recurringMatches.length === 0) return oneOffMatches;

  return [...oneOffMatches, ...recurringMatches].sort(compareRulesForExecution);
};

interface AnchorGuardParams {
  readonly context: IntradayHookContext;
  readonly rule: CashFlowRule;
  readonly target: ProjectionInstrument;
  readonly targetStatus: InstrumentLifecycleStatus;
}

// check whether roll-forward or historical one-off anchor guards suppress rule execution
const shouldSkipForAnchorGuard = ({
  context,
  rule,
  target,
  targetStatus,
}: AnchorGuardParams): boolean => {
  if (context.isRollForward && context.date < target.balanceAnchorDate) {
    return true;
  }
  return (
    rule.schedule.kind === "one_off" &&
    context.date < target.balanceAnchorDate &&
    targetStatus !== "dormant"
  );
};

interface ResolveSkipReasonParams {
  readonly rule: CashFlowRule;
  readonly target: ProjectionInstrument;
  readonly targetStatus: InstrumentLifecycleStatus;
}

// evaluate runtime lifecycle and capability skip reasons in precedence order
const resolveRuntimeSkipReason = ({
  rule,
  target,
  targetStatus,
}: ResolveSkipReasonParams): CashFlowSkipReason | null => {
  if (targetStatus === "dormant") return "target_dormant";
  if (targetStatus === "matured") return "target_matured";

  if (rule.direction === "contribution" && !target.capabilities.replenishable) {
    return "target_not_replenishable";
  }
  if (
    rule.direction === "withdrawal" &&
    !target.capabilities.partialWithdrawalAllowed
  ) {
    return "withdrawal_not_allowed";
  }

  return null;
};

// build human-readable skip warning message for a runtime skip reason
const formatSkipWarningMessage = (
  rule: CashFlowRule,
  date: CalendarDate,
  reason: CashFlowSkipReason,
): string => {
  switch (reason) {
    case "missing_target":
      return `Scheduled ${rule.direction} rule "${rule.id}" skipped on ${date} because target "${rule.targetInstrumentId}" was not found.`;
    case "target_dormant":
      return `Scheduled ${rule.direction} rule "${rule.id}" skipped on ${date} because target "${rule.targetInstrumentId}" is dormant.`;
    case "target_matured":
      return `Scheduled ${rule.direction} rule "${rule.id}" skipped on ${date} because target "${rule.targetInstrumentId}" is matured.`;
    case "target_not_replenishable":
      return `Scheduled contribution rule "${rule.id}" skipped on ${date} because target "${rule.targetInstrumentId}" is not replenishable.`;
    case "withdrawal_not_allowed":
      return `Scheduled withdrawal rule "${rule.id}" skipped on ${date} because target "${rule.targetInstrumentId}" does not allow partial withdrawals.`;
  }
};

interface ExecuteContributionParams {
  readonly context: IntradayHookContext;
  readonly rule: CashFlowRule;
  readonly target: ProjectionInstrument;
  readonly requestedAmount: number;
  readonly events: CashFlowEvent[];
}

// apply contribution credit and record event outside roll-forward
const executeContribution = ({
  context,
  rule,
  target,
  requestedAmount,
  events,
}: ExecuteContributionParams): void => {
  context.creditBalance(target.id, requestedAmount);

  if (context.isRollForward) return;

  events.push({
    date: context.date,
    ruleId: rule.id,
    targetInstrumentId: target.id,
    direction: "contribution",
    currency: target.currency,
    requestedAmount,
    appliedAmount: requestedAmount,
  });
};

interface ExecuteWithdrawalParams {
  readonly context: IntradayHookContext;
  readonly rule: CashFlowRule;
  readonly targetState: InstrumentRuntimeState;
  readonly requestedAmount: number;
  readonly events: CashFlowEvent[];
  readonly warnings: CashFlowWarning[];
}

// apply clamped withdrawal debit and record shortfall warning and event outside roll-forward
const executeWithdrawal = ({
  context,
  rule,
  targetState,
  requestedAmount,
  events,
  warnings,
}: ExecuteWithdrawalParams): void => {
  const target = targetState.instrument;
  const availableBalance = roundToCurrencyMinorUnits(
    Math.max(0, targetState.balance),
    target.currency,
  );
  const appliedAmount = Math.min(requestedAmount, availableBalance);

  if (appliedAmount > 0) {
    context.debitBalance(
      target.id,
      Math.min(appliedAmount, targetState.balance),
    );
  }

  if (context.isRollForward) return;

  if (appliedAmount < requestedAmount) {
    warnings.push({
      code: "cash_flow_insufficient_balance",
      date: context.date,
      ruleId: rule.id,
      targetInstrumentId: target.id,
      requestedAmount,
      appliedAmount,
      currency: target.currency,
      message: `Scheduled withdrawal rule "${rule.id}" requested ${requestedAmount} ${target.currency} from "${target.id}", but only ${appliedAmount} ${target.currency} was available.`,
    });
  }

  events.push({
    date: context.date,
    ruleId: rule.id,
    targetInstrumentId: target.id,
    direction: "withdrawal",
    currency: target.currency,
    requestedAmount,
    appliedAmount,
  });
};

interface ProcessRuleParams {
  readonly context: IntradayHookContext;
  readonly rule: CashFlowRule;
  readonly events: CashFlowEvent[];
  readonly warnings: CashFlowWarning[];
}

// execute a single matched cash-flow rule during phase 5
const processScheduledCashFlowRule = ({
  context,
  rule,
  events,
  warnings,
}: ProcessRuleParams): void => {
  const targetState = context.getInstrumentState(rule.targetInstrumentId);
  if (targetState === undefined) {
    if (!context.isRollForward) {
      warnings.push({
        code: "cash_flow_skipped",
        date: context.date,
        ruleId: rule.id,
        targetInstrumentId: rule.targetInstrumentId,
        direction: rule.direction,
        reason: "missing_target",
        amount: rule.amount,
        message: formatSkipWarningMessage(rule, context.date, "missing_target"),
      });
    }
    return;
  }

  const target = targetState.instrument;
  if (
    shouldSkipForAnchorGuard({
      context,
      rule,
      target,
      targetStatus: targetState.status,
    })
  ) {
    return;
  }

  const requestedAmount = roundToCurrencyMinorUnits(
    rule.amount,
    target.currency,
  );
  const skipReason = resolveRuntimeSkipReason({
    rule,
    target,
    targetStatus: targetState.status,
  });
  if (skipReason !== null) {
    if (!context.isRollForward) {
      warnings.push({
        code: "cash_flow_skipped",
        date: context.date,
        ruleId: rule.id,
        targetInstrumentId: target.id,
        direction: rule.direction,
        reason: skipReason,
        amount: requestedAmount,
        currency: target.currency,
        message: formatSkipWarningMessage(rule, context.date, skipReason),
      });
    }
    return;
  }

  if (requestedAmount <= 0) return;

  if (rule.direction === "contribution") {
    executeContribution({ context, rule, target, requestedAmount, events });
    return;
  }

  executeWithdrawal({
    context,
    rule,
    targetState,
    requestedAmount,
    events,
    warnings,
  });
};

// create phase 5 scheduled cash-flow hook handler with event and warning collectors
export const createCashFlowScheduleHandler = (
  rules: readonly CashFlowRule[],
): CashFlowScheduleHandler => {
  assertValidCashFlowRules(rules);

  const indexed = indexCashFlowRules(rules);
  const events: CashFlowEvent[] = [];
  const warnings: CashFlowWarning[] = [];

  const onScheduledCashFlow: CashFlowScheduleHandler["onScheduledCashFlow"] = (
    context,
  ) => {
    const matchedRules = collectMatchedRulesForDate(indexed, context.date);
    for (const rule of matchedRules) {
      processScheduledCashFlowRule({ context, rule, events, warnings });
    }
  };

  return {
    onScheduledCashFlow,
    getEvents: () => [...events],
    getWarnings: () => [...warnings],
  };
};
