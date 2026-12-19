import { CURRENCY_CODES, DEFAULT_FX_RATES } from "@/constants/currencies";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import { assertCurrencyCode, isCurrencyCode } from "@/utils/currency";
import { isPlainObject, isPositiveFiniteNumber } from "@/utils/guards";

// check whether rate is a finite positive number
export const isValidFxRate = (rate: unknown): rate is number =>
  isPositiveFiniteNumber(rate);

// validate structure, keys, rates, and unit base rate of an fx rate table
export const validateFxRateTable = (fxRates: FxRateTable): FxRateTable => {
  if (!isPlainObject(fxRates)) {
    throw new RangeError("FX rates table must be a non-null object.");
  }

  const baseCurrency = assertCurrencyCode(
    fxRates.baseCurrency,
    "FX base currency",
  );

  if (!isPlainObject(fxRates.rates)) {
    throw new RangeError("FX rates table must contain a rates object.");
  }

  for (const key of Object.keys(fxRates.rates)) {
    if (!isCurrencyCode(key)) {
      throw new RangeError(`Unknown currency key in FX rates table: ${key}.`);
    }
  }

  for (const code of CURRENCY_CODES) {
    if (!Object.hasOwn(fxRates.rates, code)) {
      throw new RangeError(`Missing FX rate for ${code}.`);
    }

    const rate = fxRates.rates[code];
    if (!isValidFxRate(rate)) {
      throw new RangeError(
        `Invalid FX rate for ${code}: ${String(rate)}. Must be a finite number > 0.`,
      );
    }
  }

  if (fxRates.rates[baseCurrency] !== 1) {
    throw new RangeError(
      `Base currency rate for ${baseCurrency} must equal 1.`,
    );
  }

  return fxRates;
};

// compute cross-rate from source to target currency using a validated fx table
export const getFxRate = (
  from: CurrencyCode,
  to: CurrencyCode,
  fxRates: FxRateTable,
): number => {
  validateFxRateTable(fxRates);
  const validFrom = assertCurrencyCode(from, "source currency");
  const validTo = assertCurrencyCode(to, "target currency");

  if (validFrom === validTo) return 1;

  const rate = fxRates.rates[validTo] / fxRates.rates[validFrom];
  if (!isValidFxRate(rate)) {
    throw new RangeError(
      `Computed FX rate from ${validFrom} to ${validTo} is out of range.`,
    );
  }

  return rate;
};

// return a new frozen fx rate table with the pair rate updated
export const updateFxRate = (
  fxRates: FxRateTable,
  from: CurrencyCode,
  to: CurrencyCode,
  rate: number,
): FxRateTable => {
  validateFxRateTable(fxRates);
  const validFrom = assertCurrencyCode(from, "source currency");
  const validTo = assertCurrencyCode(to, "target currency");

  if (validFrom === validTo) {
    throw new RangeError(`Cannot set self FX rate for ${validFrom}.`);
  }

  if (!isValidFxRate(rate)) {
    throw new RangeError(
      `Invalid FX rate from ${validFrom} to ${validTo}: ${String(rate)}. Must be a finite number > 0.`,
    );
  }

  const nextRates: Record<CurrencyCode, number> = { ...fxRates.rates };

  if (validFrom === fxRates.baseCurrency) {
    nextRates[validTo] = rate;
  } else if (validTo === fxRates.baseCurrency) {
    nextRates[validFrom] = 1 / rate;
  } else {
    nextRates[validTo] = nextRates[validFrom] * rate;
  }

  const nextTable: FxRateTable = Object.freeze({
    baseCurrency: fxRates.baseCurrency,
    rates: Object.freeze(nextRates),
  });

  return validateFxRateTable(nextTable);
};

// return a fresh frozen copy of default fx rates
export const resetFxRates = (): FxRateTable =>
  Object.freeze({
    baseCurrency: DEFAULT_FX_RATES.baseCurrency,
    rates: Object.freeze({ ...DEFAULT_FX_RATES.rates }),
  });

// compare fx rate tables by value across registered currencies
export const areFxRateTablesEqual = (
  a: FxRateTable,
  b: FxRateTable,
): boolean => {
  if (a === b) return true;
  if (a.baseCurrency !== b.baseCurrency) return false;
  return CURRENCY_CODES.every((code) => a.rates[code] === b.rates[code]);
};
