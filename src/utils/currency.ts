import {
  CURRENCIES,
  CURRENCY_CODES,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import type {
  ConvertCurrencyFn,
  CurrencyCode,
  CurrencyConverter,
  CurrencyDefinition,
  FxRateTable,
  GetFxRateFn,
  WithFxRateFn,
} from "@/models/currency";

const FLOAT64_INTEGER_BOUNDARY = 4503599627370496;

const normalizeZero = (value: number): number =>
  Object.is(value, -0) || value === 0 ? 0 : value;

const assertCurrencyCode = (
  value: unknown,
  label = "currency",
): CurrencyCode => {
  if (!isCurrencyCode(value)) {
    throw new RangeError(`Unsupported ${label} code: ${String(value)}.`);
  }
  return value;
};

const assertFiniteAmount = (amount: unknown): number => {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new RangeError(
      `Invalid monetary amount: ${String(amount)}. Must be a finite number.`,
    );
  }
  return amount;
};

const shiftDecimalExponent = (value: number, exponentDelta: number): number => {
  const [mantissa, exponent = "0"] = value.toString().split("e");
  return Number(`${mantissa}e${Number(exponent) + exponentDelta}`);
};

export const isCurrencyCode = (value: unknown): value is CurrencyCode =>
  typeof value === "string" && Object.hasOwn(CURRENCIES, value);

export const getCurrencyDefinition = (
  code: CurrencyCode,
): CurrencyDefinition => {
  const validCode = assertCurrencyCode(code);
  return CURRENCIES[validCode];
};

export const listCurrencies = (): readonly CurrencyDefinition[] =>
  CURRENCY_CODES.map((code) => CURRENCIES[code]);

export const isValidFxRate = (rate: unknown): rate is number =>
  typeof rate === "number" && Number.isFinite(rate) && rate > 0;

export const validateFxRateTable = (fxRates: FxRateTable): FxRateTable => {
  if (
    fxRates === null ||
    typeof fxRates !== "object" ||
    Array.isArray(fxRates)
  ) {
    throw new RangeError("FX rates table must be a non-null object.");
  }

  const baseCurrency = assertCurrencyCode(
    fxRates.baseCurrency,
    "FX base currency",
  );

  if (
    fxRates.rates === null ||
    typeof fxRates.rates !== "object" ||
    Array.isArray(fxRates.rates)
  ) {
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

export const resetFxRates = (): FxRateTable =>
  Object.freeze({
    baseCurrency: DEFAULT_FX_RATES.baseCurrency,
    rates: Object.freeze({ ...DEFAULT_FX_RATES.rates }),
  });

export const roundToCurrencyMinorUnits = (
  amount: number,
  currency: CurrencyCode,
): number => {
  const validAmount = assertFiniteAmount(amount);
  const validCurrency = assertCurrencyCode(currency);

  if (validAmount === 0) return 0;

  const absAmount = Math.abs(validAmount);
  // float64 numbers >= 2^52 already have integer precision
  if (absAmount >= FLOAT64_INTEGER_BOUNDARY) {
    return normalizeZero(validAmount);
  }

  const minorUnitDigits: number = CURRENCIES[validCurrency].minorUnitDigits;
  if (minorUnitDigits === 0) {
    return normalizeZero(Math.sign(validAmount) * Math.round(absAmount));
  }

  const halfUnit = 0.5 * Math.pow(10, -minorUnitDigits);
  if (absAmount < halfUnit) return 0;

  const shifted = shiftDecimalExponent(absAmount, minorUnitDigits);
  const rounded = shiftDecimalExponent(Math.round(shifted), -minorUnitDigits);

  return normalizeZero(Math.sign(validAmount) * rounded);
};

export const createCurrencyConverter = (
  fxRates: FxRateTable,
): CurrencyConverter => {
  validateFxRateTable(fxRates);

  const snapshot: FxRateTable = Object.freeze({
    baseCurrency: fxRates.baseCurrency,
    rates: Object.freeze({ ...fxRates.rates }),
  });

  const getRate: GetFxRateFn = (from, to) => {
    const validFrom = assertCurrencyCode(from, "source currency");
    const validTo = assertCurrencyCode(to, "target currency");

    if (validFrom === validTo) return 1;

    const rate = snapshot.rates[validTo] / snapshot.rates[validFrom];
    if (!isValidFxRate(rate)) {
      throw new RangeError(
        `Computed FX rate from ${validFrom} to ${validTo} is out of range.`,
      );
    }

    return rate;
  };

  const convert: ConvertCurrencyFn = (amount, from, to, options) => {
    const validAmount = assertFiniteAmount(amount);
    const validFrom = assertCurrencyCode(from, "source currency");
    const validTo = assertCurrencyCode(to, "target currency");

    let raw = normalizeZero(validAmount);

    if (validFrom !== validTo) {
      const converted = validAmount * getRate(validFrom, validTo);
      if (!Number.isFinite(converted)) {
        throw new RangeError(
          `Currency conversion overflow from ${validFrom} to ${validTo}.`,
        );
      }
      raw = normalizeZero(converted);
    }

    if (options?.round) {
      return roundToCurrencyMinorUnits(raw, validTo);
    }

    return raw;
  };

  const withRate: WithFxRateFn = (from, to, rate) =>
    createCurrencyConverter(updateFxRate(snapshot, from, to, rate));

  return Object.freeze({
    fxRates: snapshot,
    getRate,
    convert,
    withRate,
  });
};
