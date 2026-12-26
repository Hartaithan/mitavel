import { useFormatters } from "@/i18n/hooks";
import type {
  FormatCurrencyOptions,
  FormattedCurrencyParts,
} from "@/i18n/models/format";
import type {
  ConvertMoneyOptions,
  CurrencyCode,
  CurrencyConverter,
  FxRateTable,
} from "@/models/currency";
import { useSettingsStore } from "@/store/settings";
import { createCurrencyConverter } from "@/utils/currency-converter";
import { useShallow } from "zustand/react/shallow";

export interface CurrencyActions {
  readonly setDisplayCurrency: (currency: CurrencyCode) => void;
  readonly setFxRate: (
    from: CurrencyCode,
    to: CurrencyCode,
    rate: number,
  ) => void;
  readonly resetFxRates: () => void;
}

export interface DisplayMoneyHelpers {
  readonly displayCurrency: CurrencyCode;
  readonly convert: (
    amount: number,
    from: CurrencyCode,
    to: CurrencyCode,
    options?: ConvertMoneyOptions,
  ) => number;
  readonly toDisplay: (
    amount: number,
    from: CurrencyCode,
    options?: ConvertMoneyOptions,
  ) => number;
  readonly format: (
    amount: number,
    currency?: CurrencyCode,
    options?: FormatCurrencyOptions,
  ) => string;
  readonly formatDisplay: (
    amount: number,
    from: CurrencyCode,
    options?: FormatCurrencyOptions,
  ) => string;
  readonly formatDisplayParts: (
    amount: number,
    from: CurrencyCode,
    options?: FormatCurrencyOptions,
  ) => FormattedCurrencyParts;
}

export const useDisplayCurrency = (): CurrencyCode =>
  useSettingsStore((state) => state.displayCurrency);

export const useFxRates = (): FxRateTable =>
  useSettingsStore((state) => state.fxRates);

export const useCurrencyActions = (): CurrencyActions =>
  useSettingsStore(
    useShallow((state) => ({
      setDisplayCurrency: state.setDisplayCurrency,
      setFxRate: state.setFxRate,
      resetFxRates: state.resetFxRates,
    })),
  );

const converterCache = new WeakMap<FxRateTable, CurrencyConverter>();

const getCachedConverter = (fxRates: FxRateTable): CurrencyConverter => {
  const cached = converterCache.get(fxRates);
  if (cached) return cached;

  const converter = createCurrencyConverter(fxRates);
  converterCache.set(fxRates, converter);
  return converter;
};

export const useCurrencyConverter = (): CurrencyConverter => {
  const fxRates = useFxRates();
  return getCachedConverter(fxRates);
};

export const useDisplayMoney = (): DisplayMoneyHelpers => {
  const displayCurrency = useDisplayCurrency();
  const converter = useCurrencyConverter();
  const { formatCurrency, formatCurrencyParts } = useFormatters();
  return {
    displayCurrency,
    convert: (amount, from, to, options) =>
      converter.convert(amount, from, to, options),
    toDisplay: (amount, from, options) =>
      converter.convert(amount, from, displayCurrency, options),
    format: (amount, currency = displayCurrency, options) =>
      formatCurrency(amount, currency, options),
    formatDisplay: (amount, from, options) =>
      formatCurrency(
        converter.convert(amount, from, displayCurrency),
        displayCurrency,
        options,
      ),
    formatDisplayParts: (amount, from, options) =>
      formatCurrencyParts(
        converter.convert(amount, from, displayCurrency),
        displayCurrency,
        options,
      ),
  };
};
