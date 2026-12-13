import type {
  ConvertCurrencyFn,
  CurrencyConverter,
  FxRateTable,
  GetFxRateFn,
  WithFxRateFn,
} from "@/models/currency";
import {
  assertCurrencyCode,
  roundToCurrencyMinorUnits,
} from "@/utils/currency";
import {
  isValidFxRate,
  updateFxRate,
  validateFxRateTable,
} from "@/utils/fx-rates";
import { assertFiniteNumber, normalizeZero } from "@/utils/number";

// build pair rate lookup backed by a validated frozen fx rate snapshot
const createGetRate =
  (snapshot: FxRateTable): GetFxRateFn =>
  (from, to) => {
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

// build amount converter using the bound rate lookup and optional minor-unit rounding
const createConvert =
  (getRate: GetFxRateFn): ConvertCurrencyFn =>
  (amount, from, to, options) => {
    const validAmount = assertFiniteNumber(amount, "monetary amount");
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

// create an immutable currency converter from an fx rate table
export const createCurrencyConverter = (
  fxRates: FxRateTable,
): CurrencyConverter => {
  validateFxRateTable(fxRates);

  const snapshot: FxRateTable = Object.freeze({
    baseCurrency: fxRates.baseCurrency,
    rates: Object.freeze({ ...fxRates.rates }),
  });

  const getRate = createGetRate(snapshot);
  const convert = createConvert(getRate);
  const withRate: WithFxRateFn = (from, to, rate) =>
    createCurrencyConverter(updateFxRate(snapshot, from, to, rate));

  return Object.freeze({
    fxRates: snapshot,
    getRate,
    convert,
    withRate,
  });
};
