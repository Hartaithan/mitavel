export const CURRENCIES = Object.freeze({
  RUB: Object.freeze({
    code: "RUB",
    symbol: "₽",
    minorUnitDigits: 2,
  }),
  USD: Object.freeze({
    code: "USD",
    symbol: "$",
    minorUnitDigits: 2,
  }),
} as const);

type RegistryCurrencyCode = keyof typeof CURRENCIES;

export const CURRENCY_CODES = Object.freeze(
  Object.keys(CURRENCIES) as RegistryCurrencyCode[],
);

export const DEFAULT_DISPLAY_CURRENCY: RegistryCurrencyCode = "RUB";

export const DEFAULT_FX_RATES = Object.freeze({
  baseCurrency: "USD" as RegistryCurrencyCode,
  rates: Object.freeze({
    USD: 1,
    RUB: 90,
  } satisfies Record<RegistryCurrencyCode, number>),
});
