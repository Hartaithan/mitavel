import type { InstrumentFormError } from "@/features/portfolio/models/instrument-form";
import { parseDecimalInput } from "@/features/portfolio/utils/decimal-input";
import {
  MAX_HORIZON_MONTHS,
  MIN_ROLL_FORWARD_BASE_YEAR,
} from "@/features/projection-engine/engine/validation";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import {
  addMonths,
  isValidCalendarDate,
  parseCalendarDate,
} from "@/features/projection-engine/utils/calendar-date";

export interface FieldValidationSuccess<T> {
  readonly ok: true;
  readonly value: T;
}

export interface FieldValidationFailure {
  readonly ok: false;
  readonly error: InstrumentFormError;
}

export type FieldValidationResult<T> =
  FieldValidationSuccess<T> | FieldValidationFailure;

export const getMinAllowedBalanceAnchorDate = (
  calculationAnchorDate: CalendarDate,
): CalendarDate | undefined => {
  const { year } = parseCalendarDate(calculationAnchorDate);
  if (year < MIN_ROLL_FORWARD_BASE_YEAR) return undefined;
  return addMonths(calculationAnchorDate, -MAX_HORIZON_MONTHS);
};

export const validateNonNegativeBalance = (
  raw: string,
): FieldValidationResult<number> => {
  const parsed = parseDecimalInput(raw);
  if (!parsed.ok) {
    if (parsed.reason === "empty") {
      return {
        ok: false,
        error: { key: "portfolio.validation.balanceRequired" },
      };
    }
    return { ok: false, error: { key: "portfolio.validation.balanceInvalid" } };
  }
  if (parsed.value < 0) {
    return {
      ok: false,
      error: { key: "portfolio.validation.balanceNegative" },
    };
  }
  return { ok: true, value: parsed.value };
};

export const validateActiveAnchorDate = (
  balanceAnchorDate: string,
  startDate: CalendarDate,
  calculationAnchorDate: CalendarDate,
): FieldValidationResult<CalendarDate> => {
  if (!isValidCalendarDate(balanceAnchorDate)) {
    return { ok: false, error: { key: "portfolio.validation.dateInvalid" } };
  }
  if (balanceAnchorDate < startDate) {
    return {
      ok: false,
      error: { key: "portfolio.validation.anchorBeforeStart" },
    };
  }
  if (balanceAnchorDate > calculationAnchorDate) {
    return {
      ok: false,
      error: {
        key: "portfolio.validation.anchorAfterCalculationDate",
        params: { date: calculationAnchorDate },
      },
    };
  }
  const minAllowed = getMinAllowedBalanceAnchorDate(calculationAnchorDate);
  if (minAllowed !== undefined && balanceAnchorDate < minAllowed) {
    return {
      ok: false,
      error: {
        key: "portfolio.validation.anchorTooOld",
        params: { date: calculationAnchorDate },
      },
    };
  }
  return { ok: true, value: balanceAnchorDate };
};
