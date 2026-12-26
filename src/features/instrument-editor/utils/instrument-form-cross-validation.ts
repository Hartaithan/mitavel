import type {
  InstrumentFormError,
  InstrumentFormFieldErrors,
  InstrumentFormFieldName,
} from "@/features/instrument-editor/models/instrument-form";
import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { MaturityValidationError } from "@/features/projection-engine/models/maturity";
import type { RoutingValidationError } from "@/features/projection-engine/models/simulation";
import { validateCashFlowRules } from "@/features/projection-engine/utils/cash-flow-schedule";
import { validateMaturityActions } from "@/features/projection-engine/utils/maturity-validation";
import { validateInterestRouting } from "@/features/projection-engine/utils/routing";
import type { TranslationKey } from "@/i18n/models/translation";
import { indexById } from "@/utils/collection";

type MutableFormFieldErrors = Partial<
  Record<InstrumentFormFieldName, InstrumentFormError>
>;

type DependentErrorKey =
  | "portfolio.validation.dependentCurrencyChange"
  | "portfolio.validation.dependentDisableReplenishable"
  | "portfolio.validation.dependentDisablePartialWithdrawal"
  | "portfolio.validation.dependentStartDateShift"
  | "portfolio.validation.dependentGeneric";

interface CrossValidationContext {
  readonly candidate: ProjectionInstrument;
  readonly previousInstrument: ProjectionInstrument | undefined;
  readonly candidateInstruments: readonly ProjectionInstrument[];
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly cashFlowRules: readonly CashFlowRule[];
  readonly calculationAnchorDate: CalendarDate;
  readonly fieldErrors: MutableFormFieldErrors;
  readonly dependentGroups: Map<DependentErrorKey, string[]>;
}

const ROUTING_SOURCE_ERROR_KEYS = {
  missing_target: "portfolio.validation.routingTargetNotFound",
  self_cycle: "portfolio.validation.routingSelfTarget",
  currency_mismatch: "portfolio.validation.routingCurrencyMismatch",
  target_not_replenishable:
    "portfolio.validation.routingTargetNotReplenishable",
  routing_cycle: "portfolio.validation.routingCycleDetected",
} as const satisfies Readonly<
  Record<RoutingValidationError["code"], TranslationKey>
>;

const ROUTING_DEPENDENT_KEYS: Readonly<
  Record<RoutingValidationError["code"], DependentErrorKey>
> = {
  missing_target: "portfolio.validation.dependentGeneric",
  self_cycle: "portfolio.validation.dependentGeneric",
  currency_mismatch: "portfolio.validation.dependentCurrencyChange",
  target_not_replenishable:
    "portfolio.validation.dependentDisableReplenishable",
  routing_cycle: "portfolio.validation.dependentGeneric",
};

type MaturityKey = Exclude<
  MaturityValidationError["code"],
  "target_unavailable_on_maturity_date" | "rollover_start_date_mismatch"
>;

const MATURITY_STATIC_ERROR_KEYS = {
  missing_target: "portfolio.validation.maturityTargetNotFound",
  self_target: "portfolio.validation.maturitySelfTarget",
  currency_mismatch: "portfolio.validation.maturityCurrencyMismatch",
  target_not_replenishable:
    "portfolio.validation.maturityTargetNotReplenishable",
} as const satisfies Readonly<Record<MaturityKey, TranslationKey>>;

const MATURITY_DEPENDENT_KEYS: Readonly<
  Record<MaturityValidationError["code"], DependentErrorKey>
> = {
  missing_target: "portfolio.validation.dependentGeneric",
  self_target: "portfolio.validation.dependentGeneric",
  currency_mismatch: "portfolio.validation.dependentCurrencyChange",
  target_not_replenishable:
    "portfolio.validation.dependentDisableReplenishable",
  target_unavailable_on_maturity_date:
    "portfolio.validation.dependentStartDateShift",
  rollover_start_date_mismatch: "portfolio.validation.dependentStartDateShift",
};

const buildMaturitySourceError = (
  code: MaturityValidationError["code"],
  maturityDate: CalendarDate,
): InstrumentFormError => {
  if (code === "target_unavailable_on_maturity_date") {
    return {
      key: "portfolio.validation.maturityTargetUnavailable",
      params: { date: maturityDate },
    };
  }
  if (code === "rollover_start_date_mismatch") {
    return {
      key: "portfolio.validation.rolloverStartDateMismatch",
      params: { date: maturityDate },
    };
  }
  return { key: MATURITY_STATIC_ERROR_KEYS[code] };
};

const setFieldErrorIfAbsent = (
  fieldErrors: MutableFormFieldErrors,
  field: InstrumentFormFieldName,
  error: InstrumentFormError,
): void => {
  if (fieldErrors[field] === undefined) {
    fieldErrors[field] = error;
  }
};

const addDependentName = (
  groups: Map<DependentErrorKey, string[]>,
  key: DependentErrorKey,
  name: string,
): void => {
  const existing = groups.get(key);
  if (existing === undefined) {
    groups.set(key, [name]);
    return;
  }
  if (!existing.includes(name)) {
    existing.push(name);
  }
};

const collectRoutingErrors = (ctx: CrossValidationContext): void => {
  const { candidate, candidateInstruments, instrumentsById } = ctx;
  const routingResult = validateInterestRouting(candidateInstruments);

  for (const error of routingResult.errors) {
    const inCycle = error.cyclePath?.includes(candidate.id) ?? false;
    if (error.sourceInstrumentId === candidate.id) {
      setFieldErrorIfAbsent(ctx.fieldErrors, "routingTargetInstrumentId", {
        key: ROUTING_SOURCE_ERROR_KEYS[error.code],
      });
      continue;
    }

    if (
      error.code === "routing_cycle" &&
      inCycle &&
      candidate.interestRouting.kind === "transfer"
    ) {
      setFieldErrorIfAbsent(ctx.fieldErrors, "routingTargetInstrumentId", {
        key: "portfolio.validation.routingCycleDetected",
      });
      continue;
    }

    if (error.targetInstrumentId === candidate.id) {
      const dependentName =
        instrumentsById.get(error.sourceInstrumentId)?.name ??
        error.sourceInstrumentId;
      addDependentName(
        ctx.dependentGroups,
        ROUTING_DEPENDENT_KEYS[error.code],
        dependentName,
      );
    }
  }
};

const collectMaturityErrors = (ctx: CrossValidationContext): void => {
  const {
    candidate,
    candidateInstruments,
    instrumentsById,
    calculationAnchorDate,
  } = ctx;
  const maturityResult = validateMaturityActions(
    candidateInstruments,
    calculationAnchorDate,
  );

  for (const error of maturityResult.errors) {
    if (error.sourceInstrumentId === candidate.id) {
      let maturityDate = calculationAnchorDate;
      if (isTermDeposit(candidate)) {
        maturityDate = candidate.maturityDate;
      }
      setFieldErrorIfAbsent(
        ctx.fieldErrors,
        "maturityTargetInstrumentId",
        buildMaturitySourceError(error.code, maturityDate),
      );
      continue;
    }

    if (error.targetInstrumentId === candidate.id) {
      const dependentName =
        instrumentsById.get(error.sourceInstrumentId)?.name ??
        error.sourceInstrumentId;
      addDependentName(
        ctx.dependentGroups,
        MATURITY_DEPENDENT_KEYS[error.code],
        dependentName,
      );
    }
  }
};

const collectCashFlowErrors = (ctx: CrossValidationContext): void => {
  const { candidate, previousInstrument, candidateInstruments, cashFlowRules } =
    ctx;
  const rulesById = indexById(cashFlowRules);
  const cashFlowResult = validateCashFlowRules(
    cashFlowRules,
    candidateInstruments,
  );

  for (const error of cashFlowResult.errors) {
    if (error.targetInstrumentId !== candidate.id) continue;
    const ruleName = rulesById.get(error.ruleId)?.name ?? error.ruleId;
    if (error.code === "target_not_replenishable") {
      addDependentName(
        ctx.dependentGroups,
        "portfolio.validation.dependentDisableReplenishable",
        ruleName,
      );
    } else if (error.code === "withdrawal_not_allowed") {
      addDependentName(
        ctx.dependentGroups,
        "portfolio.validation.dependentDisablePartialWithdrawal",
        ruleName,
      );
    }
  }

  if (
    previousInstrument !== undefined &&
    previousInstrument.currency !== candidate.currency
  ) {
    for (const rule of cashFlowRules) {
      if (rule.targetInstrumentId !== candidate.id) continue;
      addDependentName(
        ctx.dependentGroups,
        "portfolio.validation.dependentCurrencyChange",
        rule.name ?? rule.id,
      );
    }
  }
};

interface CollectCrossInstrumentErrorsParams {
  readonly candidate: ProjectionInstrument;
  readonly previousInstrument: ProjectionInstrument | undefined;
  readonly candidateInstruments: readonly ProjectionInstrument[];
  readonly cashFlowRules: readonly CashFlowRule[];
  readonly calculationAnchorDate: CalendarDate;
}

interface CrossInstrumentValidationResult {
  readonly fieldErrors: InstrumentFormFieldErrors;
  readonly formErrors: readonly InstrumentFormError[];
}

export const collectCrossInstrumentErrors = ({
  candidate,
  previousInstrument,
  candidateInstruments,
  cashFlowRules,
  calculationAnchorDate,
}: CollectCrossInstrumentErrorsParams): CrossInstrumentValidationResult => {
  const fieldErrors: MutableFormFieldErrors = {};
  const ctx: CrossValidationContext = {
    candidate,
    previousInstrument,
    candidateInstruments,
    instrumentsById: indexById(candidateInstruments),
    cashFlowRules,
    calculationAnchorDate,
    fieldErrors,
    dependentGroups: new Map<DependentErrorKey, string[]>(),
  };

  collectRoutingErrors(ctx);
  collectMaturityErrors(ctx);
  collectCashFlowErrors(ctx);

  const formErrors = Array.from(ctx.dependentGroups.entries()).map(
    ([key, names]) => ({
      key,
      params: { dependents: names.join(", ") },
    }),
  );

  return { fieldErrors, formErrors };
};
