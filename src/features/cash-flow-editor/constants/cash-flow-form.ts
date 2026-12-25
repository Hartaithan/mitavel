import type {
  CashFlowScheduleKind,
  CashFlowTargetIssueKind,
} from "@/features/cash-flow-editor/models/cash-flow-form";
import type { StaticTranslationKey } from "@/features/form/models/select";
import type {
  CashFlowCadence,
  CashFlowDirection,
} from "@/features/projection-engine/models/cash-flow";

export const DIRECTION_OPTION_KEYS: Readonly<
  Record<CashFlowDirection, StaticTranslationKey>
> = {
  contribution: "cashFlows.direction.contributionWithSign",
  withdrawal: "cashFlows.direction.withdrawalWithSign",
};

export const NO_COMPATIBLE_TARGETS_KEYS: Readonly<
  Record<CashFlowDirection, StaticTranslationKey>
> = {
  contribution: "cashFlows.form.noCompatibleContributionTargets",
  withdrawal: "cashFlows.form.noCompatibleWithdrawalTargets",
};

export const TARGET_ISSUE_BANNER_KEYS: Readonly<
  Record<CashFlowTargetIssueKind, StaticTranslationKey>
> = {
  missing_target: "cashFlows.validation.targetNotFound",
  target_not_replenishable: "cashFlows.validation.targetNotReplenishable",
  withdrawal_not_allowed: "cashFlows.validation.withdrawalNotAllowed",
  target_matured: "cashFlows.validation.targetMatured",
};

export const SCHEDULE_KIND_OPTION_KEYS: Readonly<
  Record<CashFlowScheduleKind, StaticTranslationKey>
> = {
  recurring: "cashFlows.scheduleKind.recurring",
  one_off: "cashFlows.scheduleKind.oneOff",
};

export const CADENCE_OPTION_KEYS: Readonly<
  Record<CashFlowCadence, StaticTranslationKey>
> = {
  weekly: "cashFlows.cadence.weekly",
  biweekly: "cashFlows.cadence.biweekly",
  monthly: "cashFlows.cadence.monthly",
  quarterly: "cashFlows.cadence.quarterly",
  annual: "cashFlows.cadence.annual",
};
