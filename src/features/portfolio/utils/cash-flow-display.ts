import type { CashFlowTargetIssueKind } from "@/features/cash-flow-editor/models/cash-flow-form";
import { evaluateCashFlowTarget } from "@/features/cash-flow-editor/utils/cash-flow-targets";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowCadence,
  CashFlowRule,
  CashFlowRuleId,
  CashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { validateCashFlowRules } from "@/features/projection-engine/utils/cash-flow-schedule";
import { DEFAULT_LOCALE, LOCALES } from "@/i18n/locales";
import type { LocaleFormatters } from "@/i18n/models/format";
import type { Locale } from "@/i18n/models/locale";
import type { Translator } from "@/i18n/models/translation";
import { compareIds, indexById } from "@/utils/collection";

// resolve trimmed rule name or localized direction fallback
export const getCashFlowDisplayName = (
  rule: CashFlowRule,
  t: Translator,
): string => {
  const trimmed = rule.name?.trim();
  if (trimmed) return trimmed;
  return rule.direction === "contribution"
    ? t("cashFlows.row.unnamedContribution")
    : t("cashFlows.row.unnamedWithdrawal");
};

// resolve localized cadence label for recurring cash-flow schedules
export const getCashFlowCadenceLabel = (
  cadence: CashFlowCadence,
  t: Translator,
): string => {
  switch (cadence) {
    case "weekly":
      return t("cashFlows.cadence.weekly");
    case "biweekly":
      return t("cashFlows.cadence.biweekly");
    case "monthly":
      return t("cashFlows.cadence.monthly");
    case "quarterly":
      return t("cashFlows.cadence.quarterly");
    case "annual":
      return t("cashFlows.cadence.annual");
  }
};

// build localized schedule summary covering one-off dates and recurring cadence, dayOfMonth, and bounds
export const getCashFlowScheduleSummary = (
  schedule: CashFlowSchedule,
  t: Translator,
  formatCalendarDate: LocaleFormatters["formatCalendarDate"],
): string => {
  if (schedule.kind === "one_off") {
    return t("cashFlows.row.scheduleOneOff", {
      date: formatCalendarDate(schedule.date),
    });
  }

  const cadence = getCashFlowCadenceLabel(schedule.cadence, t);
  const startDate = formatCalendarDate(schedule.startDate);
  const endDate =
    schedule.endDate !== undefined
      ? formatCalendarDate(schedule.endDate)
      : undefined;
  const day = schedule.dayOfMonth;

  if (day !== undefined && endDate !== undefined) {
    return t("cashFlows.row.scheduleRecurringRangeWithDay", {
      cadence,
      day,
      startDate,
      endDate,
    });
  }
  if (day !== undefined) {
    return t("cashFlows.row.scheduleRecurringWithDay", {
      cadence,
      day,
      startDate,
    });
  }
  if (endDate !== undefined) {
    return t("cashFlows.row.scheduleRecurringRange", {
      cadence,
      startDate,
      endDate,
    });
  }
  return t("cashFlows.row.scheduleRecurring", { cadence, startDate });
};

// format signed rule amount in the target instrument currency, or as a plain signed decimal if target is missing
export const formatCashFlowSignedAmount = (
  rule: CashFlowRule,
  targetInstrument: ProjectionInstrument | undefined,
  formatters: LocaleFormatters,
): string => {
  const signedAmount =
    rule.direction === "contribution" ? rule.amount : -rule.amount;
  if (targetInstrument !== undefined) {
    return formatters.formatCurrency(signedAmount, targetInstrument.currency, {
      signed: true,
    });
  }
  return formatters.formatNumber(signedAmount, {
    signed: true,
    maximumFractionDigits: 2,
  });
};

// index static engine target errors and pre-anchor matured targets by rule id for row warning badges
export const getCashFlowTargetIssueMap = (
  rules: readonly CashFlowRule[],
  instruments: readonly ProjectionInstrument[],
  calculationAnchorDate: CalendarDate,
): ReadonlyMap<CashFlowRuleId, CashFlowTargetIssueKind> => {
  const issues = new Map<CashFlowRuleId, CashFlowTargetIssueKind>();
  const validation = validateCashFlowRules(rules, instruments);
  for (const error of validation.errors) {
    if (!issues.has(error.ruleId)) {
      issues.set(error.ruleId, error.code);
    }
  }

  const instrumentsById = indexById(instruments);
  for (const rule of rules) {
    if (issues.has(rule.id)) continue;
    const issue = evaluateCashFlowTarget(
      instrumentsById.get(rule.targetInstrumentId),
      rule.direction,
      calculationAnchorDate,
    );
    if (issue !== null) {
      issues.set(rule.id, issue);
    }
  }

  return issues;
};

// resolve localized badge text for a target issue kind
export const getCashFlowTargetIssueLabel = (
  issue: CashFlowTargetIssueKind,
  t: Translator,
): string => {
  switch (issue) {
    case "missing_target":
      return t("cashFlows.row.targetMissing");
    case "target_not_replenishable":
      return t("cashFlows.row.targetIncompatibleContribution");
    case "withdrawal_not_allowed":
      return t("cashFlows.row.targetIncompatibleWithdrawal");
    case "target_matured":
      return t("cashFlows.row.targetMatured");
  }
};

const getScheduleKindRank = (rule: CashFlowRule): number =>
  rule.schedule.kind === "recurring" ? 0 : 1;

const getDirectionRank = (rule: CashFlowRule): number =>
  rule.direction === "contribution" ? 0 : 1;

// sort rules: recurring -> one-off, contribution -> withdrawal, label ascending -> id ascending
export const sortCashFlowRulesForDisplay = (
  rules: readonly CashFlowRule[],
  t: Translator,
  locale: Locale = DEFAULT_LOCALE,
): readonly CashFlowRule[] => {
  const localeTag = LOCALES[locale].tag;
  return [...rules].sort((left, right) => {
    const scheduleDiff = getScheduleKindRank(left) - getScheduleKindRank(right);
    if (scheduleDiff !== 0) return scheduleDiff;

    const directionDiff = getDirectionRank(left) - getDirectionRank(right);
    if (directionDiff !== 0) return directionDiff;

    const leftLabel = getCashFlowDisplayName(left, t).toLowerCase();
    const rightLabel = getCashFlowDisplayName(right, t).toLowerCase();
    const labelDiff = leftLabel.localeCompare(rightLabel, localeTag);
    if (labelDiff !== 0) return labelDiff;

    return compareIds(left.id, right.id);
  });
};
