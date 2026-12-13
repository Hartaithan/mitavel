import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type {
  ValidateInstrumentDateInvariantsParams,
  ValidateInstrumentInvariantsParams,
} from "@/features/projection-engine/models/accrual-engine";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import { assertCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { assertValidPayoutSchedule } from "@/features/projection-engine/utils/payout-schedule";
import { isCurrencyCode } from "@/utils/currency";
import { isPlainObject } from "@/utils/guards";

export const MIN_HORIZON_MONTHS = 1;
export const MAX_HORIZON_MONTHS = 120;
export const MIN_ROLL_FORWARD_BASE_YEAR = 11;

// assert value is a finite non-negative number
export const assertNonNegativeFinite = (
  value: unknown,
  label: string,
): number => {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new RangeError(
      `Invalid ${label}: ${String(value)}. Must be a finite number >= 0.`,
    );
  }
  return value;
};

// validate horizonMonths as an integer in 1..120
export const assertValidHorizonMonths = (horizonMonths: unknown): number => {
  if (
    typeof horizonMonths !== "number" ||
    !Number.isSafeInteger(horizonMonths) ||
    horizonMonths < MIN_HORIZON_MONTHS ||
    horizonMonths > MAX_HORIZON_MONTHS
  ) {
    throw new RangeError(
      `Invalid horizonMonths: ${String(horizonMonths)}. Must be an integer between ${MIN_HORIZON_MONTHS} and ${MAX_HORIZON_MONTHS}.`,
    );
  }
  return horizonMonths;
};

// validate instrument capabilities flags
const validateCapabilitiesShape = (
  instrumentId: string,
  capabilities: unknown,
): void => {
  if (
    !isPlainObject(capabilities) ||
    typeof capabilities.replenishable !== "boolean" ||
    typeof capabilities.partialWithdrawalAllowed !== "boolean"
  ) {
    throw new RangeError(
      `Invalid capabilities for instrument "${instrumentId}".`,
    );
  }
};

// validate instrument interestRouting shape
const validateInterestRoutingShape = (
  instrumentId: string,
  interestRouting: unknown,
): void => {
  if (!isPlainObject(interestRouting)) {
    throw new RangeError(
      `Invalid interestRouting for instrument "${instrumentId}".`,
    );
  }

  const routingKind = interestRouting.kind;
  if (
    routingKind !== "capitalize" &&
    routingKind !== "withdraw" &&
    routingKind !== "transfer"
  ) {
    throw new RangeError(
      `Invalid interestRouting kind for instrument "${instrumentId}": ${String(routingKind)}.`,
    );
  }

  if (
    routingKind === "transfer" &&
    (typeof interestRouting.targetInstrumentId !== "string" ||
      interestRouting.targetInstrumentId.length === 0)
  ) {
    throw new RangeError(
      `Instrument "${instrumentId}" with transfer routing must specify a non-empty targetInstrumentId.`,
    );
  }
};

// validate runtime object shape, id, kind, capabilities, and interestRouting
export const validateInstrumentShape = (
  instrument: unknown,
): ProjectionInstrument => {
  // reject non-object or missing/empty id
  if (!isPlainObject(instrument)) {
    throw new RangeError("Each instrument must be a non-null object.");
  }
  if (typeof instrument.id !== "string" || instrument.id.length === 0) {
    throw new RangeError("Each instrument must have a non-empty string id.");
  }

  // validate kind discriminator
  if (
    instrument.kind !== "term_deposit" &&
    instrument.kind !== "savings_account"
  ) {
    throw new RangeError(
      `Invalid kind for instrument "${instrument.id}": ${String(instrument.kind)}.`,
    );
  }

  // validate nested capability and routing objects
  validateCapabilitiesShape(instrument.id, instrument.capabilities);
  validateInterestRoutingShape(instrument.id, instrument.interestRouting);

  return instrument as unknown as ProjectionInstrument;
};

// validate startDate and balanceAnchorDate invariants against calculationAnchorDate
const validateInstrumentDateInvariants = ({
  instrument,
  calculationAnchorDate,
  minAllowedBalanceAnchorDate,
}: ValidateInstrumentDateInvariantsParams): CalendarDate => {
  const startDate = assertCalendarDate(
    instrument.startDate,
    `startDate for instrument "${instrument.id}"`,
  );
  const balanceAnchorDate = assertCalendarDate(
    instrument.balanceAnchorDate,
    `balanceAnchorDate for instrument "${instrument.id}"`,
  );

  // enforce exact anchor equality for future-starting instruments
  if (startDate > calculationAnchorDate) {
    if (balanceAnchorDate !== startDate) {
      throw new RangeError(
        `Future-starting instrument "${instrument.id}" must have balanceAnchorDate (${balanceAnchorDate}) equal to startDate (${startDate}).`,
      );
    }
    return startDate;
  }

  // enforce bounded anchor window for active/past instruments
  if (balanceAnchorDate < startDate) {
    throw new RangeError(
      `Instrument "${instrument.id}" has balanceAnchorDate (${balanceAnchorDate}) before startDate (${startDate}).`,
    );
  }
  if (balanceAnchorDate > calculationAnchorDate) {
    throw new RangeError(
      `Instrument "${instrument.id}" has balanceAnchorDate (${balanceAnchorDate}) after calculationAnchorDate (${calculationAnchorDate}).`,
    );
  }
  if (
    minAllowedBalanceAnchorDate !== undefined &&
    balanceAnchorDate < minAllowedBalanceAnchorDate
  ) {
    throw new RangeError(
      `Instrument "${instrument.id}" has balanceAnchorDate (${balanceAnchorDate}) more than ${MAX_HORIZON_MONTHS} months before calculationAnchorDate (${calculationAnchorDate}).`,
    );
  }

  return startDate;
};

// validate term deposit maturityDate invariant
const validateTermDepositInvariants = (
  instrument: TermDepositInstrument,
  startDate: CalendarDate,
): void => {
  const maturityDate = assertCalendarDate(
    instrument.maturityDate,
    `maturityDate for instrument "${instrument.id}"`,
  );
  if (maturityDate <= startDate) {
    throw new RangeError(
      `Term deposit "${instrument.id}" must have maturityDate (${maturityDate}) after startDate (${startDate}).`,
    );
  }
};

// validate savings account accrualBasis and payout schedule pairing
const validateSavingsAccountInvariants = (
  instrument: SavingsAccountInstrument,
): void => {
  if (
    instrument.accrualBasis !== "daily_balance" &&
    instrument.accrualBasis !== "min_monthly_balance"
  ) {
    throw new RangeError(
      `Invalid accrualBasis for savings account "${instrument.id}": ${String(instrument.accrualBasis)}.`,
    );
  }

  if (
    instrument.accrualBasis === "min_monthly_balance" &&
    instrument.payoutSchedule.kind !== "first_day_of_month"
  ) {
    throw new RangeError(
      `Savings account "${instrument.id}" with min_monthly_balance accrualBasis must use "first_day_of_month" payoutSchedule.`,
    );
  }
};

// validate instrument numeric fields, schedule, accrual basis, and date invariants
export const validateInstrumentInvariants = ({
  instrument,
  calculationAnchorDate,
  minAllowedBalanceAnchorDate,
}: ValidateInstrumentInvariantsParams): void => {
  // validate currency and numeric amounts
  if (!isCurrencyCode(instrument.currency)) {
    throw new RangeError(
      `Invalid currency for instrument "${instrument.id}": ${String(instrument.currency)}.`,
    );
  }
  assertNonNegativeFinite(
    instrument.balance,
    `balance for instrument "${instrument.id}"`,
  );
  assertNonNegativeFinite(
    instrument.annualRate,
    `annualRate for instrument "${instrument.id}"`,
  );

  // validate date invariants and payout schedule
  const startDate = validateInstrumentDateInvariants({
    instrument,
    calculationAnchorDate,
    minAllowedBalanceAnchorDate,
  });
  assertValidPayoutSchedule(instrument.payoutSchedule, instrument.kind);

  // validate kind-specific invariants
  if (isTermDeposit(instrument)) {
    validateTermDepositInvariants(instrument, startDate);
    return;
  }

  validateSavingsAccountInvariants(instrument);
};
