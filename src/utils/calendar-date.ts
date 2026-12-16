import dayjs, { type Dayjs } from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";

dayjs.extend(customParseFormat);

type CalendarDateInput = string | number | Date | Dayjs | null | undefined;

type CalendarDateBoundValue = string | null | undefined;

interface CalendarDateBounds {
  readonly minDate?: CalendarDateBoundValue;
  readonly maxDate?: CalendarDateBoundValue;
}

const ISO_DATE_FORMAT = "YYYY-MM-DD";
const ISO_CALENDAR_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_PREFIX_PATTERN = /^(\d{4}-\d{2}-\d{2})[T ]/;

const matchExactIsoDayjs = (parsed: Dayjs, expected: string): Dayjs | null => {
  if (!parsed.isValid()) return null;
  if (parsed.format(ISO_DATE_FORMAT) !== expected) return null;
  return parsed;
};

const parseLowYearDayjs = (
  year: number,
  month: number,
  day: number,
  value: string,
): Dayjs | null => {
  const date = new Date(0);
  date.setFullYear(year, month - 1, day);
  date.setHours(12, 0, 0, 0);
  return matchExactIsoDayjs(dayjs(date), value);
};

const parseStrictIsoDayjs = (value: string): Dayjs | null => {
  const match = ISO_CALENDAR_DATE_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  if (year < 1) return null;
  if (year < 100) {
    return parseLowYearDayjs(year, Number(match[2]), Number(match[3]), value);
  }
  return matchExactIsoDayjs(dayjs(value, ISO_DATE_FORMAT, true), value);
};

const isValidIsoCalendarDate = (value: string): boolean =>
  parseStrictIsoDayjs(value) !== null;

const toLocalCalendarDate = (
  isoDate: CalendarDateBoundValue,
): Date | undefined => {
  if (!isoDate) return undefined;
  const parsed = parseStrictIsoDayjs(isoDate);
  if (!parsed) return undefined;
  return parsed.hour(12).minute(0).second(0).millisecond(0).toDate();
};

const normalizeIsoString = (value: string): string | null => {
  const trimmed = value.trim();
  if (isValidIsoCalendarDate(trimmed)) return trimmed;
  const match = ISO_DATETIME_PREFIX_PATTERN.exec(trimmed);
  if (!match) return null;
  const prefix = match[1];
  return isValidIsoCalendarDate(prefix) ? prefix : null;
};

const formatDayjsDate = (value: Dayjs): string | null => {
  if (!value.isValid()) return null;
  const year = value.year();
  if (year < 1 || year > 9999) return null;
  return value.format(ISO_DATE_FORMAT);
};

const normalizeCalendarDate = (input: CalendarDateInput): string | null => {
  if (input == null) return null;
  if (typeof input === "string") return normalizeIsoString(input);
  if (typeof input === "number") {
    return Number.isFinite(input) ? formatDayjsDate(dayjs(input)) : null;
  }
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : formatDayjsDate(dayjs(input));
  }
  if (dayjs.isDayjs(input)) return formatDayjsDate(input);
  return null;
};

const isCalendarDateInBounds = (
  isoDate: string,
  bounds?: CalendarDateBounds,
): boolean => {
  if (!isValidIsoCalendarDate(isoDate)) return false;
  const minDate = bounds?.minDate;
  if (minDate && isValidIsoCalendarDate(minDate) && isoDate < minDate) {
    return false;
  }
  const maxDate = bounds?.maxDate;
  if (maxDate && isValidIsoCalendarDate(maxDate) && isoDate > maxDate) {
    return false;
  }
  return true;
};

const resolveCalendarDateSelection = (
  input: CalendarDateInput,
  bounds?: CalendarDateBounds,
): string | null => {
  const normalized = normalizeCalendarDate(input);
  if (!normalized) return null;
  return isCalendarDateInBounds(normalized, bounds) ? normalized : null;
};

export {
  isCalendarDateInBounds,
  isValidIsoCalendarDate,
  normalizeCalendarDate,
  resolveCalendarDateSelection,
  toLocalCalendarDate,
  type CalendarDateBounds,
  type CalendarDateBoundValue,
  type CalendarDateInput,
};
