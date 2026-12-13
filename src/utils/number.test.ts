import { assertFiniteNumber, normalizeZero } from "@/utils/number";

describe("normalizeZero", () => {
  it("normalizes -0 and 0 to unsigned 0 while preserving other numbers", () => {
    expect(Object.is(normalizeZero(-0), 0)).toBe(true);
    expect(Object.is(normalizeZero(0), 0)).toBe(true);
    expect(normalizeZero(42)).toBe(42);
    expect(normalizeZero(-3.14)).toBe(-3.14);
    expect(Number.isNaN(normalizeZero(Number.NaN))).toBe(true);
    expect(normalizeZero(Number.POSITIVE_INFINITY)).toBe(
      Number.POSITIVE_INFINITY,
    );
  });
});

describe("assertFiniteNumber", () => {
  it("returns finite numbers unchanged", () => {
    expect(assertFiniteNumber(0)).toBe(0);
    expect(Object.is(assertFiniteNumber(-0), -0)).toBe(true);
    expect(assertFiniteNumber(123.45)).toBe(123.45);
    expect(assertFiniteNumber(-99.5, "monetary amount")).toBe(-99.5);
  });

  it("throws RangeError with formatted label for non-finite or non-number values", () => {
    expect(() => assertFiniteNumber(Number.NaN)).toThrow(
      new RangeError("Invalid number: NaN. Must be a finite number."),
    );
    expect(() =>
      assertFiniteNumber(Number.POSITIVE_INFINITY, "monetary amount"),
    ).toThrow(
      new RangeError(
        "Invalid monetary amount: Infinity. Must be a finite number.",
      ),
    );
    expect(() => assertFiniteNumber("100", "rate")).toThrow(
      new RangeError("Invalid rate: 100. Must be a finite number."),
    );
    expect(() => assertFiniteNumber(null)).toThrow(RangeError);
    expect(() => assertFiniteNumber(undefined)).toThrow(RangeError);
  });
});
