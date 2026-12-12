import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentKind,
  PayoutSchedule,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { PayoutCheckResult } from "@/features/projection-engine/models/simulation";
import {
  assertCalendarDate,
  isFirstDayOfMonth,
  isLastDayOfMonth,
  parseCalendarDate,
  resolveDayOfMonth,
} from "@/features/projection-engine/utils/calendar-date";

// match date against already-validated payout schedule and optional maturityDate
const matchesValidatedSchedule = (
  date: CalendarDate,
  schedule: PayoutSchedule,
  maturityDate?: CalendarDate,
): boolean => {
  switch (schedule.kind) {
    case "first_day_of_month":
      return isFirstDayOfMonth(date);
    case "last_day_of_month":
      return isLastDayOfMonth(date);
    case "day_of_month": {
      const { year, month } = parseCalendarDate(date);
      return date === resolveDayOfMonth(year, month, schedule.day);
    }
    case "at_maturity":
      return date === maturityDate;
  }
};

// validate payout schedule shape and constraints against optional instrument kind
export const assertValidPayoutSchedule = (
  schedule: PayoutSchedule,
  instrumentKind?: InstrumentKind,
): void => {
  // guard against non-object runtime inputs
  if (schedule === null || typeof schedule !== "object") {
    throw new RangeError("Invalid payout schedule: expected an object.");
  }

  switch (schedule.kind) {
    case "first_day_of_month":
    case "last_day_of_month":
      return;
    case "day_of_month": {
      // enforce integer day_of_month in 1..31
      if (
        !Number.isSafeInteger(schedule.day) ||
        schedule.day < 1 ||
        schedule.day > 31
      ) {
        throw new RangeError(
          `Invalid day_of_month payout schedule: ${String(schedule.day)}. Must be an integer between 1 and 31.`,
        );
      }
      return;
    }
    case "at_maturity": {
      // reject maturity-only schedule on non-term-deposit instruments
      if (instrumentKind !== undefined && instrumentKind !== "term_deposit") {
        throw new RangeError(
          `Invalid payout schedule "at_maturity" for ${instrumentKind}.`,
        );
      }
      return;
    }
    default: {
      throw new RangeError(
        `Unsupported payout schedule kind: ${String((schedule as { kind?: unknown }).kind)}.`,
      );
    }
  }
};

// check whether date matches the given payout schedule
export const isScheduledPayoutDate = (
  date: CalendarDate,
  schedule: PayoutSchedule,
  maturityDate?: CalendarDate,
): boolean => {
  const validDate = assertCalendarDate(date, "payout check date");
  assertValidPayoutSchedule(schedule);

  const validMaturity =
    schedule.kind === "at_maturity"
      ? assertCalendarDate(maturityDate, "maturityDate")
      : undefined;

  return matchesValidatedSchedule(validDate, schedule, validMaturity);
};

// check whether date is the final maturity payout date for a term deposit
export const isMaturityPayoutDate = (
  date: CalendarDate,
  instrument: ProjectionInstrument,
): boolean => {
  const validDate = assertCalendarDate(date, "maturity check date");
  if (instrument.kind !== "term_deposit") {
    return false;
  }

  const validMaturity = assertCalendarDate(
    instrument.maturityDate,
    "maturityDate",
  );
  return validDate === validMaturity;
};

// determine whether an instrument pays out on date, including final maturity payout
export const shouldPayoutOnDate = (
  date: CalendarDate,
  instrument: ProjectionInstrument,
): PayoutCheckResult => {
  // validate check date and schedule once before matching
  const validDate = assertCalendarDate(date, "payout check date");
  assertValidPayoutSchedule(instrument.payoutSchedule, instrument.kind);

  if (instrument.kind === "term_deposit") {
    const validMaturity = assertCalendarDate(
      instrument.maturityDate,
      "maturityDate",
    );

    // emit final maturity payout on maturityDate
    if (validDate === validMaturity) {
      return { shouldPay: true, isMaturityPayout: true };
    }

    // skip payouts after term deposit has matured
    if (validDate > validMaturity) {
      return { shouldPay: false, isMaturityPayout: false };
    }

    // match periodic schedule while term deposit is active
    return {
      shouldPay: matchesValidatedSchedule(
        validDate,
        instrument.payoutSchedule,
        validMaturity,
      ),
      isMaturityPayout: false,
    };
  }

  // match periodic schedule for open-ended savings account
  return {
    shouldPay: matchesValidatedSchedule(validDate, instrument.payoutSchedule),
    isMaturityPayout: false,
  };
};
