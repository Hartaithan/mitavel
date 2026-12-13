import {
  isPlainObject,
  isTermDeposit,
} from "@/features/projection-engine/engine/predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  CurrencyIdleMap,
  MaturedBeforeAnchorWithBalanceWarning,
  MaturityActionKind,
  MaturityValidationError,
  MaturityValidationResult,
  PreAnchorMaturedDepositsResult,
  TargetedMaturityActionKind,
} from "@/features/projection-engine/models/maturity";
import { roundToCurrencyMinorUnits } from "@/utils/currency";

// compare two ascii instrument ids for deterministic ordering
const compareIds = (left: InstrumentId, right: InstrumentId): number => {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
};

interface IndexedInstruments {
  readonly sorted: readonly ProjectionInstrument[];
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
}

// build sorted list and lookup map by instrument id
const indexInstrumentsSorted = (
  instruments: readonly ProjectionInstrument[],
): IndexedInstruments => {
  const sorted = [...instruments].sort((left, right) =>
    compareIds(left.id, right.id),
  );
  const instrumentsById = new Map<InstrumentId, ProjectionInstrument>();
  for (const instrument of sorted) {
    instrumentsById.set(instrument.id, instrument);
  }
  return { sorted, instrumentsById };
};

// check whether value is a supported maturity action kind
const isMaturityActionKind = (kind: unknown): kind is MaturityActionKind => {
  if (kind === "rollover") return true;
  if (kind === "transfer") return true;
  return kind === "withdraw";
};

// check whether value is a non-empty string after trimming
const isNonEmptyString = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  return value.trim().length > 0;
};

// check whether value is a finite positive number
const isValidPositiveFiniteNumber = (value: unknown): value is number => {
  if (typeof value !== "number") return false;
  if (!Number.isFinite(value)) return false;
  return value > 0;
};

// validate runtime shape of maturityAction on a single term deposit
const assertValidMaturityActionShape = (
  instrument: TermDepositInstrument,
): void => {
  if (instrument.maturityAction === undefined) return;

  const action = instrument.maturityAction as unknown;
  if (!isPlainObject(action)) {
    throw new RangeError(
      `Invalid maturityAction for term deposit "${instrument.id}".`,
    );
  }

  const kind = action.kind;
  if (!isMaturityActionKind(kind)) {
    throw new RangeError(
      `Invalid maturityAction kind for term deposit "${instrument.id}": ${String(kind)}.`,
    );
  }

  if (kind === "withdraw") return;

  if (!isNonEmptyString(action.targetInstrumentId)) {
    throw new RangeError(
      `Term deposit "${instrument.id}" with ${kind} maturityAction must specify a non-empty targetInstrumentId.`,
    );
  }

  if (kind !== "rollover") return;

  if (action.amount === undefined) return;

  if (!isValidPositiveFiniteNumber(action.amount)) {
    throw new RangeError(
      `Invalid rollover amount for term deposit "${instrument.id}": ${String(action.amount)}. Must be a finite number > 0.`,
    );
  }
};

// validate runtime shape of maturityAction on all term deposits
export const assertValidMaturityActions = (
  instruments: readonly ProjectionInstrument[],
): void => {
  for (const instrument of instruments) {
    if (!isTermDeposit(instrument)) continue;
    assertValidMaturityActionShape(instrument);
  }
};

// check whether a term deposit matured before anchor or calculationAnchorDate
export const isPreAnchorMaturedDeposit = (
  instrument: ProjectionInstrument,
  calculationAnchorDate: CalendarDate,
): instrument is TermDepositInstrument => {
  if (!isTermDeposit(instrument)) return false;
  if (instrument.maturityDate < calculationAnchorDate) return true;
  return instrument.maturityDate < instrument.balanceAnchorDate;
};

// check whether a transfer target is not open on the source maturity date
const isTransferTargetUnavailable = (
  source: TermDepositInstrument,
  target: ProjectionInstrument,
): boolean => {
  if (target.startDate > source.maturityDate) return true;
  if (!isTermDeposit(target)) return false;
  return target.maturityDate <= source.maturityDate;
};

interface ValidateTargetParams {
  readonly source: TermDepositInstrument;
  readonly target: ProjectionInstrument;
  readonly errors: MaturityValidationError[];
}

// validate static transfer target constraints
const validateTransferTarget = (params: ValidateTargetParams): void => {
  const { source, target, errors } = params;

  if (!target.capabilities.replenishable) {
    errors.push({
      code: "target_not_replenishable",
      sourceInstrumentId: source.id,
      targetInstrumentId: target.id,
      actionKind: "transfer",
      message: `Maturity transfer target "${target.id}" is not replenishable.`,
    });
  }

  if (isTransferTargetUnavailable(source, target)) {
    errors.push({
      code: "target_unavailable_on_maturity_date",
      sourceInstrumentId: source.id,
      targetInstrumentId: target.id,
      actionKind: "transfer",
      message: `Maturity transfer target "${target.id}" is unavailable on ${source.maturityDate}.`,
    });
  }
};

// validate static rollover target constraints
const validateRolloverTarget = (params: ValidateTargetParams): void => {
  const { source, target, errors } = params;

  if (target.startDate !== source.maturityDate) {
    errors.push({
      code: "rollover_start_date_mismatch",
      sourceInstrumentId: source.id,
      targetInstrumentId: target.id,
      actionKind: "rollover",
      message: `Rollover target "${target.id}" startDate (${target.startDate}) must match "${source.id}" maturityDate (${source.maturityDate}).`,
    });
  }
};

interface ValidateSourceMaturityActionParams {
  readonly source: TermDepositInstrument;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly referenceDate?: CalendarDate;
  readonly errors: MaturityValidationError[];
}

// validate static maturity action constraints for a single term deposit
const validateSourceMaturityAction = (
  params: ValidateSourceMaturityActionParams,
): void => {
  const { source, instrumentsById, referenceDate, errors } = params;

  if (source.maturityAction === undefined) return;
  if (source.maturityAction.kind === "withdraw") return;

  // skip sources already matured before referenceDate or balanceAnchorDate
  if (referenceDate !== undefined) {
    if (source.maturityDate < referenceDate) return;
  }
  if (source.maturityDate < source.balanceAnchorDate) return;

  const action = source.maturityAction;
  const actionKind: TargetedMaturityActionKind = action.kind;
  const targetId = action.targetInstrumentId;

  const target = instrumentsById.get(targetId);
  if (target === undefined) {
    errors.push({
      code: "missing_target",
      sourceInstrumentId: source.id,
      targetInstrumentId: targetId,
      actionKind,
      message: `Maturity ${actionKind} target "${targetId}" for "${source.id}" was not found.`,
    });
    return;
  }

  if (target.id === source.id) {
    errors.push({
      code: "self_target",
      sourceInstrumentId: source.id,
      targetInstrumentId: target.id,
      actionKind,
      message: `Term deposit "${source.id}" cannot ${actionKind} to itself on maturity.`,
    });
    return;
  }

  if (target.currency !== source.currency) {
    errors.push({
      code: "currency_mismatch",
      sourceInstrumentId: source.id,
      targetInstrumentId: target.id,
      actionKind,
      message: `Term deposit "${source.id}" (${source.currency}) cannot ${actionKind} to "${target.id}" (${target.currency}).`,
    });
  }

  if (actionKind === "transfer") {
    validateTransferTarget({ source, target, errors });
    return;
  }

  validateRolloverTarget({ source, target, errors });
};

// validate static maturity action constraints in deterministic lexical id order
export const validateMaturityActions = (
  instruments: readonly ProjectionInstrument[],
  referenceDate?: CalendarDate,
): MaturityValidationResult => {
  const { sorted, instrumentsById } = indexInstrumentsSorted(instruments);
  const errors: MaturityValidationError[] = [];

  for (const source of sorted) {
    if (!isTermDeposit(source)) continue;
    validateSourceMaturityAction({
      source,
      instrumentsById,
      referenceDate,
      errors,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
};

// collect pre-anchor matured deposits with non-zero balance as idle currency totals and warnings
export const collectPreAnchorMaturedDeposits = (
  instruments: readonly ProjectionInstrument[],
  calculationAnchorDate: CalendarDate,
): PreAnchorMaturedDepositsResult => {
  const { sorted } = indexInstrumentsSorted(instruments);
  const idleByCurrency: CurrencyIdleMap = {};
  const warnings: MaturedBeforeAnchorWithBalanceWarning[] = [];

  for (const instrument of sorted) {
    if (!isPreAnchorMaturedDeposit(instrument, calculationAnchorDate)) {
      continue;
    }
    if (instrument.balance <= 0) continue;

    const roundedBalance = roundToCurrencyMinorUnits(
      instrument.balance,
      instrument.currency,
    );
    if (roundedBalance <= 0) continue;

    const currentIdle = idleByCurrency[instrument.currency] ?? 0;
    idleByCurrency[instrument.currency] = roundToCurrencyMinorUnits(
      currentIdle + roundedBalance,
      instrument.currency,
    );

    warnings.push({
      code: "matured_before_anchor_with_balance",
      date: calculationAnchorDate,
      sourceInstrumentId: instrument.id,
      balance: roundedBalance,
      currency: instrument.currency,
      message: `Term deposit "${instrument.id}" matured on ${instrument.maturityDate} before anchor ${calculationAnchorDate} with balance ${roundedBalance} ${instrument.currency}.`,
    });
  }

  return { idleByCurrency, warnings };
};
