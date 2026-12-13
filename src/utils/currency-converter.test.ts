import { DEFAULT_FX_RATES } from "@/constants/currencies";
import type { CurrencyCode } from "@/models/currency";
import { createCurrencyConverter } from "@/utils/currency-converter";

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
