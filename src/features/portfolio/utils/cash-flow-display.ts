import type { CashFlowTargetIssueKind } from "@/features/cash-flow-editor/models/cash-flow-form";
import { evaluateCashFlowTarget } from "@/features/cash-flow-editor/utils/cash-flow-targets";
import type { CashFlowDisplay } from "@/features/portfolio/models/portfolio";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowCadence,
  CashFlowRule,
  CashFlowRuleId,
  CashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { validateCashFlowRules } from "@/features/projection-engine/utils/cash-flow-schedule";
import { LOCALES } from "@/i18n/locales";
import type { I18n } from "@/i18n/models/i18n";
import type {
  StaticTranslationKey,
  Translator,
} from "@/i18n/models/translation";
import { compareIds, indexById } from "@/utils/collection";

// temporary compatibility wrapper until section 4 completes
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

const resolveCashFlowDisplayName = (rule: CashFlowRule, i18n: I18n): string =>
  getCashFlowDisplayName(rule, i18n.t);

const CADENCE_LABEL_KEYS: Readonly<
  Record<CashFlowCadence, StaticTranslationKey>
> = {
  weekly: "cashFlows.cadence.weekly",
  biweekly: "cashFlows.cadence.biweekly",
  monthly: "cashFlows.cadence.monthly",
  quarterly: "cashFlows.cadence.quarterly",
  annual: "cashFlows.cadence.annual",
};

const TARGET_ISSUE_LABEL_KEYS: Readonly<
  Record<CashFlowTargetIssueKind, StaticTranslationKey>
> = {
  missing_target: "cashFlows.row.targetMissing",
  target_not_replenishable: "cashFlows.row.targetIncompatibleContribution",
  withdrawal_not_allowed: "cashFlows.row.targetIncompatibleWithdrawal",
  target_matured: "cashFlows.row.targetMatured",
};

const resolveCashFlowScheduleSummary = (
  schedule: CashFlowSchedule,
  i18n: I18n,
): string => {
  const { formatCalendarDate } = i18n.formatters;
  if (schedule.kind === "one_off") {
    return i18n.t("cashFlows.row.scheduleOneOff", {
      date: formatCalendarDate(schedule.date),
    });
  }

  const cadence = i18n.t(CADENCE_LABEL_KEYS[schedule.cadence]);
  const startDate = formatCalendarDate(schedule.startDate);
  const endDate =
    schedule.endDate !== undefined
      ? formatCalendarDate(schedule.endDate)
      : undefined;
  const day = schedule.dayOfMonth;

  if (day !== undefined && endDate !== undefined) {
    return i18n.t("cashFlows.row.scheduleRecurringRangeWithDay", {
      cadence,
      day,
      startDate,
      endDate,
    });
  }
  if (day !== undefined) {
    return i18n.t("cashFlows.row.scheduleRecurringWithDay", {
      cadence,
      day,
      startDate,
    });
  }
  if (endDate !== undefined) {
    return i18n.t("cashFlows.row.scheduleRecurringRange", {
      cadence,
      startDate,
      endDate,
    });
  }
  return i18n.t("cashFlows.row.scheduleRecurring", { cadence, startDate });
};

const formatCashFlowSignedAmount = (
  rule: CashFlowRule,
  targetInstrument: ProjectionInstrument | undefined,
  i18n: I18n,
): string => {
  const signedAmount =
    rule.direction === "contribution" ? rule.amount : -rule.amount;
  if (targetInstrument !== undefined) {
    return i18n.formatters.formatCurrency(
      signedAmount,
      targetInstrument.currency,
      { signed: true },
    );
  }
  return i18n.formatters.formatNumber(signedAmount, {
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

const getScheduleKindRank = (rule: CashFlowRule): number =>
  rule.schedule.kind === "recurring" ? 0 : 1;

const getDirectionRank = (rule: CashFlowRule): number =>
  rule.direction === "contribution" ? 0 : 1;

// sort rules: recurring -> one-off, contribution -> withdrawal, label ascending -> id ascending
const sortCashFlowRules = (
  rules: readonly CashFlowRule[],
  i18n: I18n,
): readonly CashFlowRule[] => {
  if (rules.length <= 1) return rules;
  const localeTag = LOCALES[i18n.locale].tag;
  return [...rules].sort((left, right) => {
    const scheduleDiff = getScheduleKindRank(left) - getScheduleKindRank(right);
    if (scheduleDiff !== 0) return scheduleDiff;

    const directionDiff = getDirectionRank(left) - getDirectionRank(right);
    if (directionDiff !== 0) return directionDiff;

    const leftLabel = resolveCashFlowDisplayName(left, i18n).toLocaleLowerCase(
      localeTag,
    );
    const rightLabel = resolveCashFlowDisplayName(
      right,
      i18n,
    ).toLocaleLowerCase(localeTag);
    const labelDiff = leftLabel.localeCompare(rightLabel, localeTag);
    if (labelDiff !== 0) return labelDiff;

    return compareIds(left.id, right.id);
  });
};

export const createCashFlowDisplay = (i18n: I18n): CashFlowDisplay => ({
  displayName: (rule) => resolveCashFlowDisplayName(rule, i18n),
  cadenceLabel: (cadence) => i18n.t(CADENCE_LABEL_KEYS[cadence]),
  scheduleSummary: (schedule) => resolveCashFlowScheduleSummary(schedule, i18n),
  signedAmount: (rule, targetInstrument) =>
    formatCashFlowSignedAmount(rule, targetInstrument, i18n),
  targetIssueLabel: (issue) => i18n.t(TARGET_ISSUE_LABEL_KEYS[issue]),
  sortRules: (rules) => sortCashFlowRules(rules, i18n),
});
