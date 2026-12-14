import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import type { SettingsState } from "@/store/models/settings";
import { resetFxRates, updateFxRate } from "@/utils/fx-rates";
import { create } from "zustand";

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
