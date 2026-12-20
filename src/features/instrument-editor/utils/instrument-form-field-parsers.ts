import {
  parseDecimalInput,
  parsePositiveIntInput,
  shiftDecimalExponent,
} from "@/features/form/utils/decimal-input";
import {
  MAX_ANNUAL_RATE_PERCENT,
  MAX_PAYOUT_DAY_OF_MONTH,
} from "@/features/instrument-editor/constants/instrument-form";
import type {
  FieldErrorRecorder,
  InstrumentFormDraft,
} from "@/features/instrument-editor/models/instrument-form";
import { isSavingsPayoutAllowedForAccrualBasis } from "@/features/instrument-editor/utils/instrument-predicates";
import {
  validateActiveAnchorDate,
  validateNonNegativeBalance,
} from "@/features/portfolio/utils/instrument-field-validation";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InterestRouting,
  SavingsPayoutSchedule,
  TermDepositPayoutSchedule,
} from "@/features/projection-engine/models/instrument";
import type { MaturityAction } from "@/features/projection-engine/models/maturity";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import type { CurrencyCode } from "@/models/currency";
import { isCurrencyCode } from "@/utils/currency";

export const parseBalanceField = (
  raw: string,
  recordError: FieldErrorRecorder,
): number | undefined => {
  const result = validateNonNegativeBalance(raw);
  if (!result.ok) {
    recordError("balance", result.error);
    return undefined;
  }
  return result.value;
};

export const parseAnnualRateField = (
  raw: string,
  recordError: FieldErrorRecorder,
): number | undefined => {
  const parsed = parseDecimalInput(raw);
  if (!parsed.ok) {
    if (parsed.reason === "empty") {
      recordError("annualRate", { key: "portfolio.validation.rateRequired" });
    } else {
      recordError("annualRate", { key: "portfolio.validation.rateInvalid" });
    }
    return undefined;
  }
  if (parsed.value < 0) {
    recordError("annualRate", { key: "portfolio.validation.rateNegative" });
    return undefined;
  }
  if (parsed.value > MAX_ANNUAL_RATE_PERCENT) {
    recordError("annualRate", { key: "portfolio.validation.rateTooHigh" });
    return undefined;
  }
  return shiftDecimalExponent(parsed.value, -2);
};

export const parseCurrencyField = (
  currency: CurrencyCode,
  recordError: FieldErrorRecorder,
): CurrencyCode | undefined => {
  if (!isCurrencyCode(currency)) {
    recordError("currency", { key: "portfolio.toast.saveFailed" });
    return undefined;
  }
  return currency;
};

export const parseAnchorDateField = (
  rawAnchorDate: string,
  startDate: CalendarDate | undefined,
  calculationAnchorDate: CalendarDate,
  recordError: FieldErrorRecorder,
): CalendarDate | undefined => {
  if (!isValidCalendarDate(rawAnchorDate)) {
    recordError("balanceAnchorDate", {
      key: "portfolio.validation.dateInvalid",
    });
    return undefined;
  }
  if (startDate === undefined) return rawAnchorDate;

  if (startDate > calculationAnchorDate) {
    if (rawAnchorDate !== startDate) {
      recordError("balanceAnchorDate", {
        key: "portfolio.validation.plannedAnchorMustEqualStart",
      });
      return undefined;
    }
    return rawAnchorDate;
  }

  const result = validateActiveAnchorDate(
    rawAnchorDate,
    startDate,
    calculationAnchorDate,
  );
  if (!result.ok) {
    recordError("balanceAnchorDate", result.error);
    return undefined;
  }
  return result.value;
};

export const parseStartDateField = (
  rawStartDate: string,
  recordError: FieldErrorRecorder,
): CalendarDate | undefined => {
  if (!isValidCalendarDate(rawStartDate)) {
    recordError("startDate", { key: "portfolio.validation.dateInvalid" });
    return undefined;
  }
  return rawStartDate;
};

export const parseRoutingField = (
  draft: InstrumentFormDraft,
  recordError: FieldErrorRecorder,
): InterestRouting | undefined => {
  if (draft.interestRoutingKind === "transfer") {
    const targetId = draft.routingTargetInstrumentId.trim();
    if (targetId.length === 0) {
      recordError("routingTargetInstrumentId", {
        key: "portfolio.validation.routingTargetRequired",
      });
      return undefined;
    }
    return { kind: "transfer", targetInstrumentId: targetId };
  }
  return { kind: draft.interestRoutingKind };
};

const parsePeriodicPayoutDay = (
  rawDay: string,
  recordError: FieldErrorRecorder,
): number | undefined => {
  const parsedDay = parsePositiveIntInput(rawDay);
  if (!parsedDay.ok || parsedDay.value > MAX_PAYOUT_DAY_OF_MONTH) {
    recordError("payoutDay", { key: "portfolio.validation.payoutDayInvalid" });
    return undefined;
  }
  return parsedDay.value;
};

export const parseTermDepositPayout = (
  draft: InstrumentFormDraft,
  recordError: FieldErrorRecorder,
): TermDepositPayoutSchedule | undefined => {
  if (draft.payoutScheduleKind === "day_of_month") {
    const day = parsePeriodicPayoutDay(draft.payoutDay, recordError);
    if (day === undefined) return undefined;
    return { kind: "day_of_month", day };
  }
  return { kind: draft.payoutScheduleKind };
};

export const parseSavingsPayout = (
  draft: InstrumentFormDraft,
  recordError: FieldErrorRecorder,
): SavingsPayoutSchedule | undefined => {
  if (draft.payoutScheduleKind === "at_maturity") {
    recordError("payoutScheduleKind", {
      key: "portfolio.validation.savingsAtMaturityInvalid",
    });
    return undefined;
  }
  const payoutKind = draft.payoutScheduleKind;
  const allowed = isSavingsPayoutAllowedForAccrualBasis(
    draft.accrualBasis,
    payoutKind,
  );
  if (!allowed) {
    recordError("payoutScheduleKind", {
      key: "portfolio.validation.minMonthlyRequiresFirstDay",
    });
  }
  if (payoutKind === "day_of_month") {
    const day = parsePeriodicPayoutDay(draft.payoutDay, recordError);
    if (!allowed || day === undefined) return undefined;
    return { kind: "day_of_month", day };
  }
  if (!allowed) return undefined;
  return { kind: payoutKind };
};

export const parseMaturityDate = (
  rawMaturityDate: string,
  startDate: CalendarDate | undefined,
  recordError: FieldErrorRecorder,
): CalendarDate | undefined => {
  if (!isValidCalendarDate(rawMaturityDate)) {
    recordError("maturityDate", { key: "portfolio.validation.dateInvalid" });
    return undefined;
  }
  if (startDate !== undefined && rawMaturityDate <= startDate) {
    recordError("maturityDate", {
      key: "portfolio.validation.maturityBeforeOrEqualStart",
    });
    return undefined;
  }
  return rawMaturityDate;
};

export const parseMaturityAction = (
  draft: InstrumentFormDraft,
  recordError: FieldErrorRecorder,
): MaturityAction | undefined => {
  if (draft.maturityActionKind === "withdraw") {
    return { kind: "withdraw" };
  }

  const targetId = draft.maturityTargetInstrumentId.trim();
  if (targetId.length === 0) {
    recordError("maturityTargetInstrumentId", {
      key: "portfolio.validation.maturityTargetRequired",
    });
  }

  if (draft.maturityActionKind === "transfer") {
    if (targetId.length === 0) return undefined;
    return { kind: "transfer", targetInstrumentId: targetId };
  }

  const rawRollover = draft.rolloverAmount.trim();
  if (rawRollover.length === 0) {
    if (targetId.length === 0) return undefined;
    return { kind: "rollover", targetInstrumentId: targetId };
  }

  const parsedRollover = parseDecimalInput(rawRollover);
  if (!parsedRollover.ok || parsedRollover.value <= 0) {
    recordError("rolloverAmount", {
      key: "portfolio.validation.rolloverAmountInvalid",
    });
    return undefined;
  }
  if (targetId.length === 0) return undefined;
  return {
    kind: "rollover",
    targetInstrumentId: targetId,
    amount: parsedRollover.value,
  };
};
