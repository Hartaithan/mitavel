import {
  CURRENCY_CODES,
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import type { FxRateTable } from "@/models/currency";
import { SETTINGS_STORAGE_KEY } from "@/store/constants/persistence";
import type {
  PersistedSettingsData,
  PersistedSettingsEnvelope,
  SettingsState,
  SettingsStoreOptions,
} from "@/store/models/settings";
import { migrateSettingsPayload } from "@/store/schema/migrations";
import { SETTINGS_SCHEMA_VERSION } from "@/store/schema/settings-schema";
import {
  createClearRecoveryStatus,
  loadPersistedState,
  savePersistedState,
} from "@/store/storage/persistence";
import { syncStorage } from "@/store/storage/sync-storage";
import { resetFxRates, updateFxRate } from "@/utils/fx-rates";
import { create, type StoreApi, type UseBoundStore } from "zustand";

// compare fx rate tables by value across registered currencies
const areFxRateTablesEqual = (a: FxRateTable, b: FxRateTable): boolean => {
  if (a === b) return true;
  if (a.baseCurrency !== b.baseCurrency) return false;
  return CURRENCY_CODES.every((code) => a.rates[code] === b.rates[code]);
};

const createDefaultSettingsEnvelope = (): PersistedSettingsEnvelope => ({
  schemaVersion: SETTINGS_SCHEMA_VERSION,
  locale: DEFAULT_LOCALE,
  displayCurrency: DEFAULT_DISPLAY_CURRENCY,
  fxRates: DEFAULT_FX_RATES,
});

// hydrate persisted settings synchronously with 4-tier recovery and bind write-through actions
export const createSettingsStore = (
  options: SettingsStoreOptions = {},
): UseBoundStore<StoreApi<SettingsState>> => {
  const storage = options.storage ?? syncStorage;
  const initial = loadPersistedState({
    storage,
    key: SETTINGS_STORAGE_KEY,
    migrate: migrateSettingsPayload,
    createDefault: createDefaultSettingsEnvelope,
  });

  return create<SettingsState>()((set, get) => {
    const applySettingsUpdate = (
      patch: Partial<PersistedSettingsData>,
    ): void => {
      const state = get();
      const nextData: PersistedSettingsData = {
        locale: state.locale,
        displayCurrency: state.displayCurrency,
        fxRates: state.fxRates,
        ...patch,
      };
      const { storageUnavailable } = savePersistedState({
        storage,
        key: SETTINGS_STORAGE_KEY,
        envelope: {
          schemaVersion: SETTINGS_SCHEMA_VERSION,
          ...nextData,
        },
      });
      set({ ...patch, storageUnavailable });
    };

    return {
      locale: initial.data.locale,
      displayCurrency: initial.data.displayCurrency,
      fxRates: initial.data.fxRates,
      recoveryStatus: initial.recoveryStatus,
      storageUnavailable: initial.storageUnavailable,
      setLocale: (locale) => {
        if (get().locale === locale) return;
        applySettingsUpdate({ locale });
      },
      setDisplayCurrency: (displayCurrency) => {
        if (get().displayCurrency === displayCurrency) return;
        applySettingsUpdate({ displayCurrency });
      },
      setFxRate: (from, to, rate) => {
        const nextFxRates = updateFxRate(get().fxRates, from, to, rate);
        applySettingsUpdate({ fxRates: nextFxRates });
      },
      resetFxRates: () => {
        if (areFxRateTablesEqual(get().fxRates, DEFAULT_FX_RATES)) return;
        applySettingsUpdate({ fxRates: resetFxRates() });
      },
      clearRecoveryStatus: createClearRecoveryStatus(get, set),
    };
  });
};

export const useSettingsStore = createSettingsStore();
