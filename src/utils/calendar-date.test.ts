import dayjs from "dayjs";
import {
  isCalendarDateInBounds,
  isValidIsoCalendarDate,
  normalizeCalendarDate,
  resolveCalendarDateSelection,
  toLocalCalendarDate,
  type CalendarDateInput,
} from "./calendar-date";

describe("isValidIsoCalendarDate", () => {
  it("accepts valid YYYY-MM-DD dates including leap years", () => {
    expect(isValidIsoCalendarDate("2026-01-01")).toBe(true);
    expect(isValidIsoCalendarDate("2024-02-29")).toBe(true);
    expect(isValidIsoCalendarDate("2000-02-29")).toBe(true);
    expect(isValidIsoCalendarDate("2026-12-31")).toBe(true);
    expect(isValidIsoCalendarDate("0001-01-01")).toBe(true);
    expect(isValidIsoCalendarDate("0050-06-15")).toBe(true);
    expect(isValidIsoCalendarDate("9999-12-31")).toBe(true);
  });

  it("rejects non-leap Feb 29 and invalid month or day values", () => {
    expect(isValidIsoCalendarDate("2025-02-29")).toBe(false);
    expect(isValidIsoCalendarDate("1900-02-29")).toBe(false);
    expect(isValidIsoCalendarDate("2025-04-31")).toBe(false);
    expect(isValidIsoCalendarDate("2025-06-31")).toBe(false);
    expect(isValidIsoCalendarDate("2025-13-01")).toBe(false);
    expect(isValidIsoCalendarDate("2025-00-15")).toBe(false);
    expect(isValidIsoCalendarDate("2025-01-00")).toBe(false);
    expect(isValidIsoCalendarDate("2025-01-32")).toBe(false);
    expect(isValidIsoCalendarDate("0000-01-01")).toBe(false);
  });

  it("rejects malformed strings", () => {
    expect(isValidIsoCalendarDate("2025-1-1")).toBe(false);
    expect(isValidIsoCalendarDate("2025-01-5")).toBe(false);
    expect(isValidIsoCalendarDate("2025/01/05")).toBe(false);
    expect(isValidIsoCalendarDate("2026-05-01T00:00:00Z")).toBe(false);
    expect(isValidIsoCalendarDate(" 2026-05-01 ")).toBe(false);
    expect(isValidIsoCalendarDate("")).toBe(false);
  });
});

describe("toLocalCalendarDate", () => {
  it("parses valid ISO calendar dates at local noon", () => {
    const parsed = toLocalCalendarDate("2026-05-01");
    expect(parsed).toBeInstanceOf(Date);
    expect(parsed?.getFullYear()).toBe(2026);
    expect(parsed?.getMonth()).toBe(4);
    expect(parsed?.getDate()).toBe(1);
    expect(parsed?.getHours()).toBe(12);
    expect(parsed?.getMinutes()).toBe(0);
    expect(parsed?.getSeconds()).toBe(0);
    expect(parsed?.getMilliseconds()).toBe(0);
  });

  it("preserves leap day and low year values", () => {
    const leap = toLocalCalendarDate("2024-02-29");
    expect(leap?.getFullYear()).toBe(2024);
    expect(leap?.getMonth()).toBe(1);
    expect(leap?.getDate()).toBe(29);

    const early = toLocalCalendarDate("0001-01-01");
    expect(early?.getFullYear()).toBe(1);
    expect(early?.getMonth()).toBe(0);
    expect(early?.getDate()).toBe(1);

    const lowYear = toLocalCalendarDate("0050-06-15");
    expect(lowYear?.getFullYear()).toBe(50);
    expect(lowYear?.getMonth()).toBe(5);
    expect(lowYear?.getDate()).toBe(15);
  });

  it("returns undefined for null, undefined, and invalid dates", () => {
    expect(toLocalCalendarDate(null)).toBeUndefined();
    expect(toLocalCalendarDate(undefined)).toBeUndefined();
    expect(toLocalCalendarDate("")).toBeUndefined();
    expect(toLocalCalendarDate("2025-02-29")).toBeUndefined();
    expect(toLocalCalendarDate("not-a-date")).toBeUndefined();
  });
});

describe("normalizeCalendarDate", () => {
  it("normalizes strict and trimmed ISO date strings", () => {
    expect(normalizeCalendarDate("2026-05-01")).toBe("2026-05-01");
    expect(normalizeCalendarDate("  2026-05-01  ")).toBe("2026-05-01");
  });

  it("extracts calendar date prefix from ISO datetimes without timezone shift", () => {
    expect(normalizeCalendarDate("2026-05-01T23:30:00-08:00")).toBe(
      "2026-05-01",
    );
    expect(normalizeCalendarDate("2026-05-01T00:00:00Z")).toBe("2026-05-01");
    expect(normalizeCalendarDate("2026-05-01 14:20:00")).toBe("2026-05-01");
    expect(normalizeCalendarDate("2025-02-29T10:00:00Z")).toBeNull();
  });

  it("formats local Date instances and finite timestamps", () => {
    const localDate = new Date(2026, 4, 15, 23, 59, 59, 0);
    expect(normalizeCalendarDate(localDate)).toBe("2026-05-15");
    expect(normalizeCalendarDate(localDate.getTime())).toBe("2026-05-15");
  });

  it("normalizes Dayjs instances", () => {
    const validDayjs = dayjs(new Date(2026, 4, 9, 12, 0, 0, 0));
    const invalidDayjs = dayjs("not-a-date");
    const outOfRangeDayjs = dayjs(new Date(2026, 4, 9, 12, 0, 0, 0)).year(0);

    expect(normalizeCalendarDate(validDayjs)).toBe("2026-05-09");
    expect(normalizeCalendarDate(invalidDayjs)).toBeNull();
    expect(normalizeCalendarDate(outOfRangeDayjs)).toBeNull();
  });

  it("returns null safely for unexpected plain objects at runtime", () => {
    expect(
      normalizeCalendarDate({} as unknown as CalendarDateInput),
    ).toBeNull();
  });

  it("returns null for invalid, empty, or non-ISO inputs", () => {
    expect(normalizeCalendarDate(null)).toBeNull();
    expect(normalizeCalendarDate(undefined)).toBeNull();
    expect(normalizeCalendarDate(new Date("invalid"))).toBeNull();
    expect(normalizeCalendarDate(Number.NaN)).toBeNull();
    expect(normalizeCalendarDate(Number.POSITIVE_INFINITY)).toBeNull();
    expect(normalizeCalendarDate(1e20)).toBeNull();
    expect(normalizeCalendarDate("05/01/2026")).toBeNull();
    expect(normalizeCalendarDate("2026-5-1")).toBeNull();
    expect(normalizeCalendarDate("")).toBeNull();
  });
});

describe("isCalendarDateInBounds", () => {
  it("validates inclusive minDate and maxDate bounds", () => {
    const bounds = { minDate: "2026-01-10", maxDate: "2026-01-20" };

    expect(isCalendarDateInBounds("2026-01-10", bounds)).toBe(true);
    expect(isCalendarDateInBounds("2026-01-15", bounds)).toBe(true);
    expect(isCalendarDateInBounds("2026-01-20", bounds)).toBe(true);
    expect(isCalendarDateInBounds("2026-01-09", bounds)).toBe(false);
    expect(isCalendarDateInBounds("2026-01-21", bounds)).toBe(false);
  });

  it("supports single-sided, omitted, and invalid bounds", () => {
    expect(
      isCalendarDateInBounds("2026-01-10", { minDate: "2026-01-10" }),
    ).toBe(true);
    expect(
      isCalendarDateInBounds("2026-01-09", { minDate: "2026-01-10" }),
    ).toBe(false);
    expect(
      isCalendarDateInBounds("2026-01-20", { maxDate: "2026-01-20" }),
    ).toBe(true);
    expect(
      isCalendarDateInBounds("2026-01-21", { maxDate: "2026-01-20" }),
    ).toBe(false);
    expect(isCalendarDateInBounds("2026-01-15")).toBe(true);
    expect(
      isCalendarDateInBounds("2026-01-15", {
        minDate: "invalid",
        maxDate: null,
      }),
    ).toBe(true);
    expect(
      isCalendarDateInBounds("2025-02-29", {
        minDate: "2025-01-01",
        maxDate: "2025-12-31",
      }),
    ).toBe(false);
  });
});

describe("resolveCalendarDateSelection", () => {
  it("normalizes input and enforces bounds", () => {
    const bounds = { minDate: "2026-05-01", maxDate: "2026-05-31" };
    const validDayjs = dayjs(new Date(2026, 4, 15, 12, 0, 0, 0));

    expect(resolveCalendarDateSelection("2026-05-01", bounds)).toBe(
      "2026-05-01",
    );
    expect(
      resolveCalendarDateSelection("2026-05-31T23:59:59-07:00", bounds),
    ).toBe("2026-05-31");
    expect(resolveCalendarDateSelection(validDayjs, bounds)).toBe("2026-05-15");
    expect(resolveCalendarDateSelection("2026-04-30", bounds)).toBeNull();
    expect(resolveCalendarDateSelection("2026-06-01", bounds)).toBeNull();
    expect(resolveCalendarDateSelection("invalid", bounds)).toBeNull();
    expect(resolveCalendarDateSelection(null, bounds)).toBeNull();
  });
});
