import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import type { Locale } from "@/i18n/types";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import { resetFxRates, updateFxRate } from "@/utils/currency";
import { create } from "zustand";

export interface SettingsState {
  readonly locale: Locale;
  readonly fxRates: FxRateTable;
  readonly displayCurrency: CurrencyCode;
  readonly setLocale: (locale: Locale) => void;
  readonly setDisplayCurrency: (currency: CurrencyCode) => void;
  readonly setFxRate: (
    from: CurrencyCode,
    to: CurrencyCode,
    rate: number,
  ) => void;
  readonly resetFxRates: () => void;
}

export const useSettingsStore = create<SettingsState>()((set) => ({
  locale: DEFAULT_LOCALE,
  fxRates: DEFAULT_FX_RATES,
  displayCurrency: DEFAULT_DISPLAY_CURRENCY,
  setLocale: (locale) => {
    set((state) => (state.locale === locale ? state : { locale }));
  },
  setDisplayCurrency: (displayCurrency) => {
    set((state) =>
      state.displayCurrency === displayCurrency ? state : { displayCurrency },
    );
  },
  setFxRate: (from, to, rate) => {
    set((state) => ({
      fxRates: updateFxRate(state.fxRates, from, to, rate),
    }));
  },
  resetFxRates: () => {
    set((state) =>
      state.fxRates === DEFAULT_FX_RATES ? state : { fxRates: resetFxRates() },
    );
  },
}));
