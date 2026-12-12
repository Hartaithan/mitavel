import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import {
  addDays,
  addMonths,
  assertCalendarDate,
  compareCalendarDates,
  daysInMonth,
  daysInYear,
  diffDays,
  isFirstDayOfMonth,
  isLastDayOfMonth,
  isLeapYear,
  isValidCalendarDate,
  parseCalendarDate,
  resolveDayOfMonth,
} from "@/features/projection-engine/utils/calendar-date";

describe("calendar-date validation and parsing", () => {
  it("parses and validates well-formed Gregorian dates", () => {
    expect(isValidCalendarDate("2026-10-01")).toBe(true);
    expect(isValidCalendarDate("2028-02-29")).toBe(true);
    expect(isValidCalendarDate("2000-02-29")).toBe(true);
    expect(isValidCalendarDate("0001-01-01")).toBe(true);
    expect(isValidCalendarDate("9999-12-31")).toBe(true);

    expect(parseCalendarDate("2026-10-15")).toEqual({
      year: 2026,
      month: 10,
      day: 15,
    });
    expect(assertCalendarDate("2028-02-29")).toBe("2028-02-29");
  });

  it("rejects malformed and impossible calendar dates with RangeError", () => {
    const invalidInputs: unknown[] = [
      "2026-02-29",
      "2100-02-29",
      "2026-04-31",
      "2026-13-01",
      "2026-00-01",
      "2026-01-00",
      "0000-01-01",
      "2026-1-1",
      "2026-10-01T00:00:00Z",
      "2026-10-01\n",
      "2026-10-01\r\n",
      "2026-10-01 ",
      " 2026-10-01",
      "",
      null,
      undefined,
      20261001,
    ];

    for (const input of invalidInputs) {
      expect(isValidCalendarDate(input)).toBe(false);
      expect(() => parseCalendarDate(input)).toThrow(RangeError);
      expect(() => assertCalendarDate(input)).toThrow(RangeError);
    }
  });
});

describe("leap years and month/year lengths", () => {
  it("applies 4-year, 100-year, and 400-year Gregorian rules", () => {
    expect(isLeapYear(2026)).toBe(false);
    expect(isLeapYear(2028)).toBe(true);
    expect(isLeapYear(2100)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);

    expect(daysInYear(2026)).toBe(365);
    expect(daysInYear(2028)).toBe(366);
    expect(daysInYear(2100)).toBe(365);
    expect(daysInYear(2000)).toBe(366);

    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2000, 2)).toBe(29);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it("throws RangeError for invalid year or month arguments", () => {
    expect(() => isLeapYear(0)).toThrow(RangeError);
    expect(() => isLeapYear(10000)).toThrow(RangeError);
    expect(() => isLeapYear(2026.5)).toThrow(RangeError);
    expect(() => daysInMonth(2026, 0)).toThrow(RangeError);
    expect(() => daysInMonth(2026, 13)).toThrow(RangeError);
  });
});

describe("addDays and diffDays", () => {
  it("handles month-end, year-end, and leap-year boundaries", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
    expect(addDays("2100-02-28", 1)).toBe("2100-03-01");
    expect(addDays("2000-02-28", 1)).toBe("2000-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2026-10-15", 0)).toBe("2026-10-15");
  });

  it("computes exact day differences and round-trips with addDays", () => {
    expect(diffDays("2026-01-01", "2027-01-01")).toBe(365);
    expect(diffDays("2028-01-01", "2029-01-01")).toBe(366);
    expect(diffDays("2026-10-15", "2026-10-01")).toBe(-14);
    expect(diffDays("2026-10-01", "2026-10-01")).toBe(0);

    const anchors: readonly CalendarDate[] = [
      "0001-01-01",
      "2026-02-28",
      "2027-12-31",
      "2028-02-29",
    ];
    for (const anchor of anchors) {
      for (const offset of [0, 1, 60, 366, 1000]) {
        const target = addDays(anchor, offset);
        expect(isValidCalendarDate(target)).toBe(true);
        expect(diffDays(anchor, target)).toBe(offset);
      }
    }
    expect(diffDays("2027-12-31", addDays("2027-12-31", -400))).toBe(-400);
    expect(diffDays("2027-12-31", addDays("2027-12-31", -1))).toBe(-1);
  });

  it("rejects non-integer offsets and out-of-range years", () => {
    expect(() => addDays("2026-01-01", 1.5)).toThrow(RangeError);
    expect(() => addDays("2026-01-01", Number.NaN)).toThrow(RangeError);
    expect(() => addDays("2026-01-01", Number.MAX_SAFE_INTEGER)).toThrow(
      RangeError,
    );
    expect(() => addDays("0001-01-01", -1)).toThrow(RangeError);
    expect(() => addDays("9999-12-31", 1)).toThrow(RangeError);
  });
});

describe("addMonths", () => {
  it("clamps month-end dates forward and backward across leap and non-leap years", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-01-31", 3)).toBe("2026-04-30");
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(addMonths("2028-03-31", -1)).toBe("2028-02-29");
  });

  it("supports zero-month offsets and sequential month-end clamping", () => {
    expect(addMonths("2026-01-31", 0)).toBe("2026-01-31");
    const first = addMonths("2026-01-31", 1);
    const second = addMonths(first, 1);
    expect(first).toBe("2026-02-28");
    expect(second).toBe("2026-03-28");
  });

  it("supports 18-month and +/-120-month horizon boundaries", () => {
    expect(addMonths("2026-10-01", 18)).toBe("2028-04-01");
    expect(addMonths("2026-10-01", 120)).toBe("2036-10-01");
    expect(addMonths("2026-10-01", -120)).toBe("2016-10-01");
  });

  it("rejects non-integer month offsets and out-of-range years", () => {
    expect(() => addMonths("2026-10-01", 1.2)).toThrow(RangeError);
    expect(() => addMonths("2026-10-01", Number.MAX_SAFE_INTEGER)).toThrow(
      RangeError,
    );
    expect(() => addMonths("0001-01-01", -1)).toThrow(RangeError);
    expect(() => addMonths("9999-12-01", 1)).toThrow(RangeError);
  });
});

describe("compareCalendarDates, month boundaries, and resolveDayOfMonth", () => {
  it("compares dates and detects first and last days of the month", () => {
    expect(compareCalendarDates("2026-10-01", "2026-10-02")).toBe(-1);
    expect(compareCalendarDates("2026-10-02", "2026-10-01")).toBe(1);
    expect(compareCalendarDates("2026-10-01", "2026-10-01")).toBe(0);

    const pairs: readonly [CalendarDate, CalendarDate][] = [
      ["0001-01-01", "9999-12-31"],
      ["2026-02-28", "2026-03-01"],
      ["2028-02-29", "2028-02-29"],
    ];
    for (const [left, right] of pairs) {
      expect(compareCalendarDates(left, left)).toBe(0);
      const reversed = compareCalendarDates(right, left);
      expect(compareCalendarDates(left, right)).toBe(
        reversed === 0 ? 0 : -reversed,
      );
    }

    expect(isFirstDayOfMonth("2026-10-01")).toBe(true);
    expect(isFirstDayOfMonth("2026-10-02")).toBe(false);

    expect(isLastDayOfMonth("2026-02-28")).toBe(true);
    expect(isLastDayOfMonth("2028-02-28")).toBe(false);
    expect(isLastDayOfMonth("2028-02-29")).toBe(true);
    expect(isLastDayOfMonth("2026-04-30")).toBe(true);
  });

  it("resolves target day_of_month with month-end clamping and bounds checking", () => {
    expect(resolveDayOfMonth(2026, 2, 31)).toBe("2026-02-28");
    expect(resolveDayOfMonth(2028, 2, 31)).toBe("2028-02-29");
    expect(resolveDayOfMonth(2026, 4, 31)).toBe("2026-04-30");
    expect(resolveDayOfMonth(2026, 10, 15)).toBe("2026-10-15");

    expect(() => resolveDayOfMonth(2026, 10, 0)).toThrow(RangeError);
    expect(() => resolveDayOfMonth(2026, 10, 32)).toThrow(RangeError);
    expect(() => resolveDayOfMonth(2026, 10, 1.5)).toThrow(RangeError);
  });
});
