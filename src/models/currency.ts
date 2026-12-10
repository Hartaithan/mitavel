import type { CURRENCIES } from "@/constants/currencies";

export type CurrencyCode = keyof typeof CURRENCIES;

export interface CurrencyDefinition<TCode extends CurrencyCode = CurrencyCode> {
  readonly code: TCode;
  readonly symbol: string;
  readonly minorUnitDigits: number;
}

export interface FxRateTable {
  readonly baseCurrency: CurrencyCode;
  readonly rates: Readonly<Record<CurrencyCode, number>>;
}

export interface ConvertMoneyOptions {
  readonly round?: boolean;
}

export type GetFxRateFn = (from: CurrencyCode, to: CurrencyCode) => number;

export type ConvertCurrencyFn = (
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  options?: ConvertMoneyOptions,
) => number;

export type WithFxRateFn = (
  from: CurrencyCode,
  to: CurrencyCode,
  rate: number,
) => CurrencyConverter;

export interface CurrencyConverter {
  readonly fxRates: FxRateTable;
  readonly getRate: GetFxRateFn;
  readonly convert: ConvertCurrencyFn;
  readonly withRate: WithFxRateFn;
}
