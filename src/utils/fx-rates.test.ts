import { DEFAULT_FX_RATES } from "@/constants/currencies";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import {
  getFxRate,
  isValidFxRate,
  resetFxRates,
  updateFxRate,
  validateFxRateTable,
} from "@/utils/fx-rates";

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
    expect(Object.isFrozen(reset)).toBe(true);
    expect(Object.isFrozen(reset.rates)).toBe(true);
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
