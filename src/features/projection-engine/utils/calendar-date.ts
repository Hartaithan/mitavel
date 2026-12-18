import type {
  CalendarDate,
  CalendarDateParts,
  ValidatedDayParts,
} from "@/features/projection-engine/models/calendar-date";

const MIN_YEAR = 1;
const MAX_YEAR = 9999;
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

// validate that value is a safe integer
const assertSafeInteger = (value: number, label: string): number => {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(
      `Invalid ${label}: ${String(value)}. Expected a safe integer.`,
    );
  }
  return value;
};

// validate that year is a safe integer within 1..9999
const assertValidYear = (year: number): number => {
  assertSafeInteger(year, "calendar year");
  if (year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(
      `Invalid calendar year: ${String(year)}. Must be between ${MIN_YEAR} and ${MAX_YEAR}.`,
    );
  }
  return year;
};

// validate that month is a safe integer within 1..12
const assertValidMonth = (month: number): number => {
  assertSafeInteger(month, "calendar month");
  if (month < 1 || month > 12) {
    throw new RangeError(
      `Invalid calendar month: ${String(month)}. Must be between 1 and 12.`,
    );
  }
  return month;
};

// evaluate gregorian leap-year rules for an already validated year
const isLeapYearUnchecked = (year: number): boolean => {
  if (year % 400 === 0) return true;
  if (year % 100 === 0) return false;
  return year % 4 === 0;
};

// return number of days in month for already validated year and month
const daysInMonthUnchecked = (year: number, month: number): number => {
  if (month === 2 && isLeapYearUnchecked(year)) {
    return 29;
  }
  return DAYS_IN_MONTH[month - 1];
};

// parse YYYY-MM-DD into calendar parts or return null when invalid
const tryParseCalendarDate = (value: unknown): CalendarDateParts | null => {
  if (typeof value !== "string") return null;
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonthUnchecked(year, month)) return null;

  return { year, month, day };
};

// validate calendar parts and format them as YYYY-MM-DD
const formatCalendarDateParts = (
  year: number,
  month: number,
  day: number,
): CalendarDate => {
  const maxDay = daysInMonth(year, month);
  assertSafeInteger(day, "calendar day");
  if (day < 1 || day > maxDay) {
    throw new RangeError(
      `Invalid calendar day: ${String(day)} for ${String(year)}-${String(month).padStart(2, "0")}.`,
    );
  }

  const yearStr = String(year).padStart(4, "0");
  const monthStr = String(month).padStart(2, "0");
  const dayStr = String(day).padStart(2, "0");
  return `${yearStr}-${monthStr}-${dayStr}` as CalendarDate;
};

// convert civil gregorian date parts to days since 1970-01-01 (howard hinnant)
const daysFromCivil = (year: number, month: number, day: number): number => {
  const adjustedYear = month <= 2 ? year - 1 : year;
  const era = Math.floor(adjustedYear / 400);
  const yoe = adjustedYear - era * 400;
  const shiftedMonth = month > 2 ? month - 3 : month + 9;
  const doy = Math.floor((153 * shiftedMonth + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
};

// convert days since 1970-01-01 back to civil gregorian date parts
const civilFromDays = (z: number): CalendarDateParts => {
  const shifted = z + 719468;
  const era = Math.floor(shifted / 146097);
  const doe = shifted - era * 146097;
  const yoe = Math.floor(
    (doe -
      Math.floor(doe / 1460) +
      Math.floor(doe / 36524) -
      Math.floor(doe / 146096)) /
      365,
  );
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = month <= 2 ? y + 1 : y;
  return { year, month, day };
};

// check whether a gregorian year (1..9999) is a leap year
export const isLeapYear = (year: number): boolean =>
  isLeapYearUnchecked(assertValidYear(year));

// return 366 for leap years and 365 for common years
export const daysInYear = (year: number): 365 | 366 =>
  isLeapYear(year) ? 366 : 365;

// return number of days in the given calendar year and month
export const daysInMonth = (year: number, month: number): number =>
  daysInMonthUnchecked(assertValidYear(year), assertValidMonth(month));

// parse a strict YYYY-MM-DD string into validated year, month, and day parts
export const parseCalendarDate = (value: unknown): CalendarDateParts => {
  const parts = tryParseCalendarDate(value);
  if (!parts) {
    throw new RangeError(`Invalid calendar date: ${String(value)}.`);
  }
  return parts;
};

// check whether value is a valid YYYY-MM-DD calendar date in 0001..9999
export const isValidCalendarDate = (value: unknown): value is CalendarDate =>
  tryParseCalendarDate(value) !== null;

// assert that value is a valid calendar date and return it typed
export const assertCalendarDate = (
  value: unknown,
  label = "calendar date",
): CalendarDate => {
  if (!isValidCalendarDate(value)) {
    throw new RangeError(`Invalid ${label}: ${String(value)}.`);
  }
  return value;
};

// shift a calendar date by a signed integer number of days
export const addDays = (date: CalendarDate, days: number): CalendarDate => {
  const { year, month, day } = parseCalendarDate(date);
  assertSafeInteger(days, "day offset");

  const targetSerial = daysFromCivil(year, month, day) + days;
  const target = civilFromDays(targetSerial);
  return formatCalendarDateParts(target.year, target.month, target.day);
};

// compute signed calendar day count from start date to end date
export const diffDays = (from: CalendarDate, to: CalendarDate): number => {
  const fromParts = parseCalendarDate(from);
  const toParts = parseCalendarDate(to);
  return (
    daysFromCivil(toParts.year, toParts.month, toParts.day) -
    daysFromCivil(fromParts.year, fromParts.month, fromParts.day)
  );
};

// shift a calendar date by signed months, clamping day to target month length
export const addMonths = (date: CalendarDate, months: number): CalendarDate => {
  const { year, month, day } = parseCalendarDate(date);
  assertSafeInteger(months, "month offset");

  const totalMonths = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = totalMonths - targetYear * 12 + 1;
  const maxDay = daysInMonth(assertValidYear(targetYear), targetMonth);
  const clampedDay = Math.min(day, maxDay);

  return formatCalendarDateParts(targetYear, targetMonth, clampedDay);
};

// compare two validated calendar dates and return -1, 0, or 1
export const compareCalendarDates = (
  left: CalendarDate,
  right: CalendarDate,
): -1 | 0 | 1 => {
  const validLeft = assertCalendarDate(left, "left calendar date");
  const validRight = assertCalendarDate(right, "right calendar date");

  if (validLeft < validRight) return -1;
  if (validLeft > validRight) return 1;
  return 0;
};

// check whether date is the 1st day of its month
export const isFirstDayOfMonth = (date: CalendarDate): boolean => {
  const { day } = parseCalendarDate(date);
  return day === 1;
};

// check whether date is the final day of its month
export const isLastDayOfMonth = (date: CalendarDate): boolean => {
  const { year, month, day } = parseCalendarDate(date);
  return day === daysInMonth(year, month);
};

// extract YYYY-MM month key from a calendar date
export const toMonthKey = (date: CalendarDate): string => date.slice(0, 7);

// clamp a target day of month to the length of the month
export const clampDayOfMonth = (targetDay: number, monthDays: number): number =>
  Math.min(targetDay, monthDays);

// build validated day parts from a verified calendar date
export const toValidatedDayParts = (date: CalendarDate): ValidatedDayParts => {
  const { year, month, day } = parseCalendarDate(date);
  const monthDays = daysInMonth(year, month);
  return {
    date,
    dayOfMonth: day,
    monthDays,
    isFirstDay: day === 1,
    isLastDay: day === monthDays,
  };
};

// resolve day_of_month (1..31) in year/month, clamping to month length
export const resolveDayOfMonth = (
  year: number,
  month: number,
  dayOfMonth: number,
): CalendarDate => {
  const validYear = assertValidYear(year);
  const validMonth = assertValidMonth(month);
  assertSafeInteger(dayOfMonth, "day_of_month");

  if (dayOfMonth < 1 || dayOfMonth > 31) {
    throw new RangeError(
      `Invalid day_of_month: ${String(dayOfMonth)}. Must be between 1 and 31.`,
    );
  }

  const clampedDay = clampDayOfMonth(
    dayOfMonth,
    daysInMonth(validYear, validMonth),
  );
  return formatCalendarDateParts(validYear, validMonth, clampedDay);
};
