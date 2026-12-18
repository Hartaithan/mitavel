import type {
  CalendarDate,
  ValidatedDayParts,
} from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentKind,
  PayoutSchedule,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { PayoutCheckResult } from "@/features/projection-engine/models/simulation";
import {
  assertCalendarDate,
  clampDayOfMonth,
  toValidatedDayParts,
} from "@/features/projection-engine/utils/calendar-date";

// match validated day parts against already-validated payout schedule and optional maturityDate
const matchesScheduleOnDay = (
  day: ValidatedDayParts,
  schedule: PayoutSchedule,
  maturityDate?: CalendarDate,
): boolean => {
  switch (schedule.kind) {
    case "first_day_of_month":
      return day.isFirstDay;
    case "last_day_of_month":
      return day.isLastDay;
    case "day_of_month":
      return day.dayOfMonth === clampDayOfMonth(schedule.day, day.monthDays);
    case "at_maturity":
      return day.date === maturityDate;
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

  return matchesScheduleOnDay(
    toValidatedDayParts(validDate),
    schedule,
    validMaturity,
  );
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

// determine whether a validated instrument pays out on pre-validated day parts
export const shouldPayoutOnValidatedDay = (
  day: ValidatedDayParts,
  instrument: ProjectionInstrument,
): PayoutCheckResult => {
  if (instrument.kind === "term_deposit") {
    // emit final maturity payout on maturityDate
    if (day.date === instrument.maturityDate) {
      return { shouldPay: true, isMaturityPayout: true };
    }

    // skip payouts after term deposit has matured
    if (day.date > instrument.maturityDate) {
      return { shouldPay: false, isMaturityPayout: false };
    }

    // match periodic schedule while term deposit is active
    return {
      shouldPay: matchesScheduleOnDay(
        day,
        instrument.payoutSchedule,
        instrument.maturityDate,
      ),
      isMaturityPayout: false,
    };
  }

  // match periodic schedule for open-ended savings account
  return {
    shouldPay: matchesScheduleOnDay(day, instrument.payoutSchedule),
    isMaturityPayout: false,
  };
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
    assertCalendarDate(instrument.maturityDate, "maturityDate");
  }

  return shouldPayoutOnValidatedDay(toValidatedDayParts(validDate), instrument);
};
