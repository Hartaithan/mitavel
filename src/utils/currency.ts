import { CURRENCIES, CURRENCY_CODES } from "@/constants/currencies";
import type { CurrencyCode, CurrencyDefinition } from "@/models/currency";
import { assertFiniteNumber, normalizeZero } from "@/utils/number";

const FLOAT64_INTEGER_BOUNDARY = 4503599627370496;

// shift base-10 decimal exponent without float multiplication drift
const shiftDecimalExponent = (value: number, exponentDelta: number): number => {
  const [mantissa, exponent = "0"] = value.toString().split("e");
  return Number(`${mantissa}e${Number(exponent) + exponentDelta}`);
};

// check whether value is a supported currency code
export const isCurrencyCode = (value: unknown): value is CurrencyCode =>
  typeof value === "string" && Object.hasOwn(CURRENCIES, value);

// validate that value is a supported currency code or throw RangeError
export const assertCurrencyCode = (
  value: unknown,
  label = "currency",
): CurrencyCode => {
  if (!isCurrencyCode(value)) {
    throw new RangeError(`Unsupported ${label} code: ${String(value)}.`);
  }
  return value;
};

// return metadata definition for a supported currency code
export const getCurrencyDefinition = (
  code: CurrencyCode,
): CurrencyDefinition => {
  const validCode = assertCurrencyCode(code);
  return CURRENCIES[validCode];
};

// return all supported currency definitions in registry order
export const listCurrencies = (): readonly CurrencyDefinition[] =>
  CURRENCY_CODES.map((code) => CURRENCIES[code]);

// round a monetary amount half away from zero to currency minor units
export const roundToCurrencyMinorUnits = (
  amount: number,
  currency: CurrencyCode,
): number => {
  const validAmount = assertFiniteNumber(amount, "monetary amount");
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
