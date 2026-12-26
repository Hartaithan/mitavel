import type {
  CashFlowTargetIssueKind,
  GetEligibleCashFlowTargetsParams,
} from "@/features/portfolio/models/portfolio";
import { classifyInstrumentLifecycle } from "@/features/portfolio/utils/instrument-predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowDirection,
  CashFlowRule,
  CashFlowRuleId,
} from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { validateCashFlowRules } from "@/features/projection-engine/utils/cash-flow-schedule";
import { indexById } from "@/utils/collection";

// check whether an instrument capability flag permits the cash-flow direction
export const hasDirectionCapability = (
  instrument: ProjectionInstrument,
  direction: CashFlowDirection,
): boolean =>
  direction === "contribution"
    ? instrument.capabilities.replenishable
    : instrument.capabilities.partialWithdrawalAllowed;

// evaluate static target existence, direction capability, and pre-anchor maturity
export const evaluateCashFlowTarget = (
  target: ProjectionInstrument | undefined,
  direction: CashFlowDirection,
  calculationAnchorDate: CalendarDate,
): CashFlowTargetIssueKind | null => {
  if (target === undefined) return "missing_target";
  if (!hasDirectionCapability(target, direction)) {
    return direction === "contribution"
      ? "target_not_replenishable"
      : "withdrawal_not_allowed";
  }
  const classified = classifyInstrumentLifecycle(target, calculationAnchorDate);
  if (classified === "matured") return "target_matured";
  return null;
};

// check whether an instrument can be selected for a cash-flow rule in the given direction
export const isInstrumentEligibleForCashFlow = (
  instrument: ProjectionInstrument,
  direction: CashFlowDirection,
  calculationAnchorDate: CalendarDate,
): boolean =>
  evaluateCashFlowTarget(instrument, direction, calculationAnchorDate) === null;

// filter instruments eligible for the direction, including planned and excluding pre-anchor matured
export const getEligibleCashFlowTargets = ({
  instruments,
  direction,
  calculationAnchorDate,
}: GetEligibleCashFlowTargetsParams): readonly ProjectionInstrument[] =>
  instruments.filter((instrument) =>
    isInstrumentEligibleForCashFlow(
      instrument,
      direction,
      calculationAnchorDate,
    ),
  );

// check whether at least one instrument supports either contributions or withdrawals
export const hasAnyEligibleCashFlowTarget = (
  instruments: readonly ProjectionInstrument[],
  calculationAnchorDate: CalendarDate,
): boolean =>
  instruments.some(
    (instrument) =>
      isInstrumentEligibleForCashFlow(
        instrument,
        "contribution",
        calculationAnchorDate,
      ) ||
      isInstrumentEligibleForCashFlow(
        instrument,
        "withdrawal",
        calculationAnchorDate,
      ),
  );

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
