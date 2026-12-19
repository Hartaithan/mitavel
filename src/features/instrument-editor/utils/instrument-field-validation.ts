import type { FieldValidationResult } from "@/features/instrument-editor/models/instrument-form";
import { parseDecimalInput } from "@/features/instrument-editor/utils/decimal-input";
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
