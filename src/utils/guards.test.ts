import {
  isNonEmptyString,
  isPlainObject,
  isPositiveFiniteNumber,
} from "@/utils/guards";

describe("isPlainObject", () => {
  it("returns true for plain objects and false for null, arrays, and primitives", () => {
    expect(isPlainObject({})).toBe(true);
    expect(isPlainObject({ key: "value" })).toBe(true);
    expect(isPlainObject(Object.create(null))).toBe(true);

    expect(isPlainObject(null)).toBe(false);
    expect(isPlainObject(undefined)).toBe(false);
    expect(isPlainObject([])).toBe(false);
    expect(isPlainObject(["a"])).toBe(false);
    expect(isPlainObject("text")).toBe(false);
    expect(isPlainObject(42)).toBe(false);
    expect(isPlainObject(true)).toBe(false);
  });
});

describe("isNonEmptyString", () => {
  it("returns true only for strings with non-whitespace characters", () => {
    expect(isNonEmptyString("abc")).toBe(true);
    expect(isNonEmptyString("  abc  ")).toBe(true);

    expect(isNonEmptyString("")).toBe(false);
    expect(isNonEmptyString("   ")).toBe(false);
    expect(isNonEmptyString("\t\n")).toBe(false);
    expect(isNonEmptyString(null)).toBe(false);
    expect(isNonEmptyString(undefined)).toBe(false);
    expect(isNonEmptyString(123)).toBe(false);
    expect(isNonEmptyString({})).toBe(false);
  });
});

describe("isPositiveFiniteNumber", () => {
  it("returns true only for finite numbers strictly greater than zero", () => {
    expect(isPositiveFiniteNumber(1)).toBe(true);
    expect(isPositiveFiniteNumber(0.0001)).toBe(true);
    expect(isPositiveFiniteNumber(Number.MAX_VALUE)).toBe(true);

    expect(isPositiveFiniteNumber(0)).toBe(false);
    expect(isPositiveFiniteNumber(-0)).toBe(false);
    expect(isPositiveFiniteNumber(-5)).toBe(false);
    expect(isPositiveFiniteNumber(Number.NaN)).toBe(false);
    expect(isPositiveFiniteNumber(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isPositiveFiniteNumber(Number.NEGATIVE_INFINITY)).toBe(false);
    expect(isPositiveFiniteNumber("10")).toBe(false);
    expect(isPositiveFiniteNumber(null)).toBe(false);
    expect(isPositiveFiniteNumber(undefined)).toBe(false);
  });
});
