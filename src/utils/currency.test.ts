import {
  CURRENCIES,
  CURRENCY_CODES,
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import type { CurrencyCode } from "@/models/currency";
import {
  assertCurrencyCode,
  getCurrencyDefinition,
  isCurrencyCode,
  listCurrencies,
  roundToCurrencyMinorUnits,
} from "@/utils/currency";

describe("currency registry and metadata", () => {
  it("exposes frozen RUB and USD metadata with RUB as default display currency", () => {
    expect(DEFAULT_DISPLAY_CURRENCY).toBe("RUB");
    expect(CURRENCY_CODES).toEqual(["RUB", "USD"]);
    expect(CURRENCIES.RUB).toEqual({
      code: "RUB",
      symbol: "₽",
      minorUnitDigits: 2,
    });
    expect(CURRENCIES.USD).toEqual({
      code: "USD",
      symbol: "$",
      minorUnitDigits: 2,
    });
    expect(DEFAULT_FX_RATES).toEqual({
      baseCurrency: "USD",
      rates: { USD: 1, RUB: 90 },
    });

    expect(Object.isFrozen(CURRENCIES)).toBe(true);
    expect(Object.isFrozen(CURRENCIES.RUB)).toBe(true);
    expect(Object.isFrozen(CURRENCIES.USD)).toBe(true);
    expect(Object.isFrozen(CURRENCY_CODES)).toBe(true);
    expect(Object.isFrozen(DEFAULT_FX_RATES)).toBe(true);
    expect(Object.isFrozen(DEFAULT_FX_RATES.rates)).toBe(true);
  });

  it("validates currency codes and throws RangeError for unknown codes at runtime", () => {
    expect(isCurrencyCode("RUB")).toBe(true);
    expect(isCurrencyCode("USD")).toBe(true);
    expect(isCurrencyCode("EUR")).toBe(false);
    expect(isCurrencyCode(null)).toBe(false);
    expect(getCurrencyDefinition("RUB").symbol).toBe("₽");
    expect(listCurrencies()).toHaveLength(2);

    expect(() =>
      getCurrencyDefinition("EUR" as unknown as CurrencyCode),
    ).toThrow(RangeError);
    expect(assertCurrencyCode("USD")).toBe("USD");
    expect(() => assertCurrencyCode("EUR", "source currency")).toThrow(
      new RangeError("Unsupported source currency code: EUR."),
    );
  });
});

describe("roundToCurrencyMinorUnits", () => {
  it("rounds half away from zero across decimal representation boundary cases", () => {
    expect(roundToCurrencyMinorUnits(1.004999999999, "USD")).toBe(1);
    expect(roundToCurrencyMinorUnits(1.005, "USD")).toBe(1.01);
    expect(roundToCurrencyMinorUnits(1.015, "USD")).toBe(1.02);
    expect(roundToCurrencyMinorUnits(2.675, "USD")).toBe(2.68);
    expect(roundToCurrencyMinorUnits(35.855, "USD")).toBe(35.86);
    expect(roundToCurrencyMinorUnits(-1.005, "USD")).toBe(-1.01);
    expect(roundToCurrencyMinorUnits(-1.015, "USD")).toBe(-1.02);
    expect(roundToCurrencyMinorUnits(-12.345, "USD")).toBe(-12.35);
    expect(roundToCurrencyMinorUnits(1000.005, "RUB")).toBe(1000.01);
    expect(roundToCurrencyMinorUnits(Number.MAX_VALUE, "USD")).toBe(
      Number.MAX_VALUE,
    );
    expect(roundToCurrencyMinorUnits(Number.MIN_VALUE, "USD")).toBe(0);
  });

  it("normalizes -0 and sub-half-unit negative values to unsigned 0", () => {
    expect(Object.is(roundToCurrencyMinorUnits(-0, "RUB"), 0)).toBe(true);
    expect(Object.is(roundToCurrencyMinorUnits(-0.001, "RUB"), 0)).toBe(true);
  });

  it("throws RangeError for non-finite amounts or unknown currency codes", () => {
    expect(() => roundToCurrencyMinorUnits(Number.NaN, "USD")).toThrow(
      RangeError,
    );
    expect(() =>
      roundToCurrencyMinorUnits(Number.POSITIVE_INFINITY, "USD"),
    ).toThrow(RangeError);
    expect(() =>
      roundToCurrencyMinorUnits(10, "EUR" as unknown as CurrencyCode),
    ).toThrow(RangeError);
  });
});
