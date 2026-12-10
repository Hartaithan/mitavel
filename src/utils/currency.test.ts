import {
  CURRENCIES,
  CURRENCY_CODES,
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import {
  createCurrencyConverter,
  getCurrencyDefinition,
  getFxRate,
  isCurrencyCode,
  isValidFxRate,
  listCurrencies,
  resetFxRates,
  roundToCurrencyMinorUnits,
  updateFxRate,
  validateFxRateTable,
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

describe("FX rate table management and validation", () => {
  it("updates base and inverse rates immutably and resets to defaults", () => {
    const updatedBase = updateFxRate(DEFAULT_FX_RATES, "USD", "RUB", 95);
    expect(getFxRate("USD", "RUB", updatedBase)).toBe(95);
    expect(getFxRate("USD", "RUB", DEFAULT_FX_RATES)).toBe(90);

    const updatedInverse = updateFxRate(DEFAULT_FX_RATES, "RUB", "USD", 0.01);
    expect(getFxRate("RUB", "USD", updatedInverse)).toBeCloseTo(0.01, 10);
    expect(getFxRate("USD", "RUB", updatedInverse)).toBeCloseTo(100, 10);

    const reset = resetFxRates();
    expect(reset).toEqual(DEFAULT_FX_RATES);
    expect(reset).not.toBe(DEFAULT_FX_RATES);
  });

  it("throws RangeError for invalid rates, self-rates, unknown codes, or malformed tables", () => {
    expect(isValidFxRate(90)).toBe(true);
    expect(isValidFxRate(0)).toBe(false);
    expect(isValidFxRate(-1)).toBe(false);
    expect(isValidFxRate(Number.NaN)).toBe(false);
    expect(isValidFxRate(Number.POSITIVE_INFINITY)).toBe(false);

    expect(() => updateFxRate(DEFAULT_FX_RATES, "USD", "USD", 1)).toThrow(
      RangeError,
    );
    expect(() => updateFxRate(DEFAULT_FX_RATES, "USD", "RUB", 0)).toThrow(
      RangeError,
    );
    expect(() => updateFxRate(DEFAULT_FX_RATES, "USD", "RUB", -5)).toThrow(
      RangeError,
    );
    expect(() =>
      updateFxRate(DEFAULT_FX_RATES, "USD", "RUB", Number.NaN),
    ).toThrow(RangeError);
    expect(() =>
      updateFxRate(DEFAULT_FX_RATES, "USD", "RUB", Number.POSITIVE_INFINITY),
    ).toThrow(RangeError);
    expect(() =>
      updateFxRate(
        DEFAULT_FX_RATES,
        "EUR" as unknown as CurrencyCode,
        "RUB",
        100,
      ),
    ).toThrow(RangeError);
    expect(() =>
      getFxRate("EUR" as unknown as CurrencyCode, "RUB", DEFAULT_FX_RATES),
    ).toThrow(RangeError);

    expect(() => validateFxRateTable(null as unknown as FxRateTable)).toThrow(
      RangeError,
    );
    expect(() =>
      validateFxRateTable(undefined as unknown as FxRateTable),
    ).toThrow(RangeError);
    expect(() =>
      validateFxRateTable({
        baseCurrency: "USD",
        rates: null as unknown as FxRateTable["rates"],
      }),
    ).toThrow(RangeError);

    const inheritedRates = Object.create({ RUB: 90 }) as Record<string, number>;
    inheritedRates.USD = 1;
    expect(() =>
      validateFxRateTable({
        baseCurrency: "USD",
        rates: inheritedRates as unknown as FxRateTable["rates"],
      }),
    ).toThrow(RangeError);

    expect(() =>
      validateFxRateTable({
        baseCurrency: "USD",
        rates: { USD: 1, RUB: 90, EUR: 0.9 } as unknown as FxRateTable["rates"],
      }),
    ).toThrow(RangeError);

    expect(() =>
      validateFxRateTable({
        baseCurrency: "EUR" as unknown as FxRateTable["baseCurrency"],
        rates: { USD: 1, RUB: 90 },
      }),
    ).toThrow(RangeError);

    expect(() =>
      validateFxRateTable({
        baseCurrency: "USD",
        rates: { USD: 2, RUB: 90 },
      }),
    ).toThrow(RangeError);
  });
});

describe("createCurrencyConverter", () => {
  it("performs identity conversion without floating-point drift and normalizes -0", () => {
    const converter = createCurrencyConverter(DEFAULT_FX_RATES);

    expect(converter.getRate("RUB", "RUB")).toBe(1);
    expect(converter.convert(123456.7890123, "RUB", "RUB")).toBe(
      123456.7890123,
    );
    expect(Object.is(converter.convert(-0, "RUB", "RUB"), 0)).toBe(true);
  });

  it("converts canonical 5,000 USD <-> 450,000 RUB and supports negative/zero amounts", () => {
    const converter = createCurrencyConverter(DEFAULT_FX_RATES);

    expect(converter.convert(5000, "USD", "RUB")).toBe(450000);
    expect(converter.convert(450000, "RUB", "USD")).toBe(5000);
    expect(converter.convert(-5000, "USD", "RUB")).toBe(-450000);
    expect(Object.is(converter.convert(0, "USD", "RUB"), 0)).toBe(true);
  });

  it("preserves full precision by default, rounds when requested, and creates immutable updates", () => {
    const converter = createCurrencyConverter(DEFAULT_FX_RATES);

    expect(converter.convert(100, "RUB", "USD")).toBe(100 / 90);
    expect(converter.convert(100, "RUB", "USD", { round: true })).toBe(1.11);

    const updated = converter.withRate("USD", "RUB", 95);
    expect(converter.getRate("USD", "RUB")).toBe(90);
    expect(updated.getRate("USD", "RUB")).toBe(95);
    expect(updated.convert(5000, "USD", "RUB")).toBe(475000);
  });

  it("throws RangeError on non-finite amounts, unknown currency codes, or conversion overflow", () => {
    const converter = createCurrencyConverter(DEFAULT_FX_RATES);

    expect(() => converter.convert(Number.NaN, "USD", "RUB")).toThrow(
      RangeError,
    );
    expect(() =>
      converter.convert(Number.POSITIVE_INFINITY, "USD", "RUB"),
    ).toThrow(RangeError);
    expect(() => converter.convert(Number.MAX_VALUE, "USD", "RUB")).toThrow(
      RangeError,
    );
    expect(() =>
      converter.convert(100, "EUR" as unknown as CurrencyCode, "RUB"),
    ).toThrow(RangeError);
    expect(() =>
      converter.getRate("EUR" as unknown as CurrencyCode, "RUB"),
    ).toThrow(RangeError);
    expect(() =>
      converter.withRate("EUR" as unknown as CurrencyCode, "RUB", 100),
    ).toThrow(RangeError);
  });
});
