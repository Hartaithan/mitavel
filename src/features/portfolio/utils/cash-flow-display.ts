import { CADENCE_LABEL_KEYS } from "@/features/portfolio/constants/cash-flow";
import type { CashFlowTargetIssueKind } from "@/features/portfolio/models/portfolio";
import type {
  CashFlowRule,
  CashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type { I18n } from "@/i18n/models/i18n";
import type { StaticTranslationKey } from "@/i18n/models/translation";
import { compareIds } from "@/utils/collection";

const TARGET_ISSUE_LABEL_KEYS: Readonly<
  Record<CashFlowTargetIssueKind, StaticTranslationKey>
> = {
  missing_target: "cashFlows.row.targetMissing",
  target_not_replenishable: "cashFlows.row.targetIncompatibleContribution",
  withdrawal_not_allowed: "cashFlows.row.targetIncompatibleWithdrawal",
  target_matured: "cashFlows.row.targetMatured",
};

export const formatCashFlowDisplayName = (
  i18n: I18n,
  rule: CashFlowRule,
): string => {
  const trimmed = rule.name?.trim();
  if (trimmed) return trimmed;
  return rule.direction === "contribution"
    ? i18n.t("cashFlows.row.unnamedContribution")
    : i18n.t("cashFlows.row.unnamedWithdrawal");
};

export const formatCashFlowScheduleSummary = (
  i18n: I18n,
  schedule: CashFlowSchedule,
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

export const formatCashFlowSignedAmount = (
  i18n: I18n,
  rule: CashFlowRule,
  targetInstrument: ProjectionInstrument | undefined,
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

export const formatCashFlowTargetIssueLabel = (
  i18n: I18n,
  issue: CashFlowTargetIssueKind,
): string => i18n.t(TARGET_ISSUE_LABEL_KEYS[issue]);

const getScheduleKindRank = (rule: CashFlowRule): number =>
  rule.schedule.kind === "recurring" ? 0 : 1;

const getDirectionRank = (rule: CashFlowRule): number =>
  rule.direction === "contribution" ? 0 : 1;

interface KeyedCashFlowRule {
  readonly rule: CashFlowRule;
  readonly scheduleRank: number;
  readonly directionRank: number;
  readonly label: string;
}

// sort rules: recurring -> one-off, contribution -> withdrawal, label ascending -> id ascending
export const sortCashFlowRules = (
  i18n: I18n,
  rules: readonly CashFlowRule[],
): readonly CashFlowRule[] => {
  if (rules.length <= 1) return rules;
  const keyed: KeyedCashFlowRule[] = rules.map((rule) => ({
    rule,
    scheduleRank: getScheduleKindRank(rule),
    directionRank: getDirectionRank(rule),
    label: formatCashFlowDisplayName(i18n, rule),
  }));
  keyed.sort((left, right) => {
    const scheduleDiff = left.scheduleRank - right.scheduleRank;
    if (scheduleDiff !== 0) return scheduleDiff;

    const directionDiff = left.directionRank - right.directionRank;
    if (directionDiff !== 0) return directionDiff;

    const labelDiff = i18n.formatters.compareText(left.label, right.label);
    if (labelDiff !== 0) return labelDiff;

    return compareIds(left.rule.id, right.rule.id);
  });
  return keyed.map((entry) => entry.rule);
};
