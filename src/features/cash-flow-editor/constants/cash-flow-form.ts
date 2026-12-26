import type { CashFlowScheduleKind } from "@/features/cash-flow-editor/models/cash-flow-form";
import type { StaticSelectOptionCollection } from "@/features/form/models/select";
import { createStaticSelectOptions } from "@/features/form/utils/select-options";
import { CADENCE_LABEL_KEYS } from "@/features/portfolio/constants/cash-flow";
import type { CashFlowTargetIssueKind } from "@/features/portfolio/models/portfolio";
import type {
  CashFlowCadence,
  CashFlowDirection,
} from "@/features/projection-engine/models/cash-flow";
import type { StaticTranslationKey } from "@/i18n/models/translation";

const DIRECTION_OPTION_KEYS: Readonly<
  Record<CashFlowDirection, StaticTranslationKey>
> = {
  contribution: "cashFlows.direction.contributionWithSign",
  withdrawal: "cashFlows.direction.withdrawalWithSign",
};

const SCHEDULE_KIND_OPTION_KEYS: Readonly<
  Record<CashFlowScheduleKind, StaticTranslationKey>
> = {
  recurring: "cashFlows.scheduleKind.recurring",
  one_off: "cashFlows.scheduleKind.oneOff",
};

export const DIRECTION_OPTIONS: StaticSelectOptionCollection<CashFlowDirection> =
  createStaticSelectOptions(DIRECTION_OPTION_KEYS);

export const SCHEDULE_KIND_OPTIONS: StaticSelectOptionCollection<CashFlowScheduleKind> =
  createStaticSelectOptions(SCHEDULE_KIND_OPTION_KEYS);

export const CADENCE_OPTIONS: StaticSelectOptionCollection<CashFlowCadence> =
  createStaticSelectOptions(CADENCE_LABEL_KEYS);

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
