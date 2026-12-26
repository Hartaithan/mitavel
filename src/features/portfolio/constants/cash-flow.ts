import type { CashFlowCadence } from "@/features/projection-engine/models/cash-flow";
import type { StaticTranslationKey } from "@/i18n/models/translation";

export const CADENCE_LABEL_KEYS: Readonly<
  Record<CashFlowCadence, StaticTranslationKey>
> = {
  weekly: "cashFlows.cadence.weekly",
  biweekly: "cashFlows.cadence.biweekly",
  monthly: "cashFlows.cadence.monthly",
  quarterly: "cashFlows.cadence.quarterly",
  annual: "cashFlows.cadence.annual",
};
