import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import {
  RECOVERY_STATUS_NONE,
  SETTINGS_STORAGE_KEY,
} from "@/store/constants/persistence";
import type { SyncKeyValueStorage } from "@/store/models/storage";
import { SETTINGS_SCHEMA_VERSION } from "@/store/schema/settings-schema";
import { createSettingsStore } from "@/store/settings";
import { getBackupStorageKey } from "@/store/storage/persistence";
import {
  createMemoryStorage,
  createSafeSyncStorage,
} from "@/store/storage/sync-storage-core";

const SETTINGS_BACKUP_KEY = getBackupStorageKey(SETTINGS_STORAGE_KEY);

describe("createSettingsStore persistence and hydration", () => {
  it("initializes with defaults on empty storage without writing to storage", () => {
    const storage = createMemoryStorage();
    const setItemSpy = jest.spyOn(storage, "setItem");

    const store = createSettingsStore({ storage });
    const state = store.getState();

    expect(state.locale).toBe(DEFAULT_LOCALE);
    expect(state.displayCurrency).toBe(DEFAULT_DISPLAY_CURRENCY);
    expect(state.fxRates).toEqual(DEFAULT_FX_RATES);
    expect(state.recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    expect(state.storageUnavailable).toBe(false);
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(SETTINGS_BACKUP_KEY)).toBeNull();
  });

  it("persists updates synchronously and rehydrates across store instances", () => {
    const storage = createMemoryStorage();
    const store1 = createSettingsStore({ storage });

    store1.getState().setLocale("ru");
    store1.getState().setDisplayCurrency("USD");
    store1.getState().setFxRate("USD", "RUB", 96);

    const store2 = createSettingsStore({ storage });
    const rehydrated = store2.getState();

    expect(rehydrated.locale).toBe("ru");
    expect(rehydrated.displayCurrency).toBe("USD");
    expect(rehydrated.fxRates).toEqual({
      baseCurrency: "USD",
      rates: { USD: 1, RUB: 96 },
    });
    expect(rehydrated.recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    expect(rehydrated.storageUnavailable).toBe(false);

    store2.getState().resetFxRates();

    const store3 = createSettingsStore({ storage });
    expect(store3.getState().fxRates).toEqual(DEFAULT_FX_RATES);
    expect(store3.getState().locale).toBe("ru");
    expect(store3.getState().displayCurrency).toBe("USD");
  });

  it("treats no-op calls as silent without notifying subscribers or writing to storage", () => {
    const storage = createMemoryStorage();
    const store = createSettingsStore({ storage });
    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    const setItemSpy = jest.spyOn(storage, "setItem");

    store.getState().setLocale(DEFAULT_LOCALE);
    store.getState().setDisplayCurrency(DEFAULT_DISPLAY_CURRENCY);
    store.getState().resetFxRates();
    store.getState().clearRecoveryStatus();

    expect(listener).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();

    unsubscribe();
  });

  it("treats resetFxRates as a no-op after rehydrating default fxRates from JSON", () => {
    const storage = createMemoryStorage();
    storage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        locale: DEFAULT_LOCALE,
        displayCurrency: DEFAULT_DISPLAY_CURRENCY,
        fxRates: DEFAULT_FX_RATES,
      }),
    );

    const store = createSettingsStore({ storage });
    expect(store.getState().fxRates).not.toBe(DEFAULT_FX_RATES);
    expect(store.getState().fxRates).toEqual(DEFAULT_FX_RATES);

    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    const setItemSpy = jest.spyOn(storage, "setItem");

    store.getState().resetFxRates();

    expect(listener).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();

    unsubscribe();
  });

  it("throws on invalid setFxRate without mutating state, notifying subscribers, or writing to storage", () => {
    const storage = createMemoryStorage();
    const store = createSettingsStore({ storage });
    store.getState().setFxRate("USD", "RUB", 94);

    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    const setItemSpy = jest.spyOn(storage, "setItem");
    const rawBefore = storage.getItem(SETTINGS_STORAGE_KEY);

    expect(() => {
      store.getState().setFxRate("USD", "RUB", -5);
    }).toThrow(RangeError);

    expect(() => {
      store.getState().setFxRate("USD", "USD", 1);
    }).toThrow(RangeError);

    expect(store.getState().fxRates.rates.RUB).toBe(94);
    expect(listener).not.toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBe(rawBefore);

    unsubscribe();
  });
});

describe("createSettingsStore 4-tier recovery", () => {
  it("Tier 1: silently merges missing currency and drops extra removed currency keys without backup", () => {
    const storageMissing = createMemoryStorage();
    storageMissing.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        locale: "ru",
        displayCurrency: "USD",
        fxRates: { baseCurrency: "USD", rates: { USD: 1 } },
      }),
    );

    const storeMissing = createSettingsStore({ storage: storageMissing });
    expect(storeMissing.getState().locale).toBe("ru");
    expect(storeMissing.getState().displayCurrency).toBe("USD");
    expect(storeMissing.getState().fxRates).toEqual({
      baseCurrency: "USD",
      rates: { USD: 1, RUB: DEFAULT_FX_RATES.rates.RUB },
    });
    expect(storeMissing.getState().recoveryStatus).toEqual(
      RECOVERY_STATUS_NONE,
    );
    expect(storageMissing.getItem(SETTINGS_BACKUP_KEY)).toBeNull();

    const storageExtra = createMemoryStorage();
    storageExtra.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        locale: "ru",
        displayCurrency: "RUB",
        fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: 95, EUR: 0.9 } },
      }),
    );

    const storeExtra = createSettingsStore({ storage: storageExtra });
    expect(storeExtra.getState().fxRates).toEqual({
      baseCurrency: "USD",
      rates: { USD: 1, RUB: 95 },
    });
    expect(storeExtra.getState().recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    expect(storageExtra.getItem(SETTINGS_BACKUP_KEY)).toBeNull();
  });

  it("Tier 2: falls back invalid locale or displayCurrency per field without backup", () => {
    const storageInvalidLocale = createMemoryStorage();
    storageInvalidLocale.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        locale: "fr",
        displayCurrency: "USD",
        fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: 91 } },
      }),
    );

    const store1 = createSettingsStore({ storage: storageInvalidLocale });
    expect(store1.getState().locale).toBe(DEFAULT_LOCALE);
    expect(store1.getState().displayCurrency).toBe("USD");
    expect(store1.getState().fxRates.rates.RUB).toBe(91);
    expect(store1.getState().recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    expect(storageInvalidLocale.getItem(SETTINGS_BACKUP_KEY)).toBeNull();

    const storageInvalidCurrency = createMemoryStorage();
    storageInvalidCurrency.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        locale: "ru",
        displayCurrency: "EUR",
        fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: 92 } },
      }),
    );

    const store2 = createSettingsStore({ storage: storageInvalidCurrency });
    expect(store2.getState().locale).toBe("ru");
    expect(store2.getState().displayCurrency).toBe(DEFAULT_DISPLAY_CURRENCY);
    expect(store2.getState().fxRates.rates.RUB).toBe(92);
    expect(store2.getState().recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    expect(storageInvalidCurrency.getItem(SETTINGS_BACKUP_KEY)).toBeNull();
  });

  it("Tier 3: partially recovers fx_rates_invalid while preserving locale and displayCurrency and creating backup", () => {
    const storage = createMemoryStorage();
    const rawCorruptFx = JSON.stringify({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      locale: "ru",
      displayCurrency: "USD",
      fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: -10 } },
    });
    storage.setItem(SETTINGS_STORAGE_KEY, rawCorruptFx);

    const store = createSettingsStore({ storage });
    const state = store.getState();

    expect(state.locale).toBe("ru");
    expect(state.displayCurrency).toBe("USD");
    expect(state.fxRates).toEqual(DEFAULT_FX_RATES);
    expect(state.recoveryStatus).toEqual({
      kind: "recovered",
      reason: "fx_rates_invalid",
      backupCreated: true,
    });
    expect(storage.getItem(SETTINGS_BACKUP_KEY)).toBe(rawCorruptFx);
  });

  it("Tier 4: performs full envelope recovery on corrupt JSON and unsupported future version", () => {
    const corruptStorage = createMemoryStorage();
    corruptStorage.setItem(SETTINGS_STORAGE_KEY, "{broken-json");

    const corruptStore = createSettingsStore({ storage: corruptStorage });
    expect(corruptStore.getState().locale).toBe(DEFAULT_LOCALE);
    expect(corruptStore.getState().displayCurrency).toBe(
      DEFAULT_DISPLAY_CURRENCY,
    );
    expect(corruptStore.getState().fxRates).toEqual(DEFAULT_FX_RATES);
    expect(corruptStore.getState().recoveryStatus).toEqual({
      kind: "recovered",
      reason: "corrupt_json",
      backupCreated: true,
    });
    expect(corruptStorage.getItem(SETTINGS_BACKUP_KEY)).toBe("{broken-json");

    const futureStorage = createMemoryStorage();
    const rawFuture = JSON.stringify({
      schemaVersion: 99,
      locale: "ru",
      displayCurrency: "USD",
      fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: 100 } },
    });
    futureStorage.setItem(SETTINGS_STORAGE_KEY, rawFuture);

    const futureStore = createSettingsStore({ storage: futureStorage });
    expect(futureStore.getState().locale).toBe(DEFAULT_LOCALE);
    expect(futureStore.getState().displayCurrency).toBe(
      DEFAULT_DISPLAY_CURRENCY,
    );
    expect(futureStore.getState().fxRates).toEqual(DEFAULT_FX_RATES);
    expect(futureStore.getState().recoveryStatus).toEqual({
      kind: "recovered",
      reason: "unsupported_version",
      backupCreated: true,
    });
    expect(futureStorage.getItem(SETTINGS_BACKUP_KEY)).toBe(rawFuture);
  });

  it("clears recovery status without writing to storage", () => {
    const storage = createMemoryStorage();
    storage.setItem(SETTINGS_STORAGE_KEY, "{corrupt");

    const store = createSettingsStore({ storage });
    expect(store.getState().recoveryStatus.kind).toBe("recovered");

    const setItemSpy = jest.spyOn(storage, "setItem");
    store.getState().clearRecoveryStatus();

    expect(store.getState().recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    expect(setItemSpy).not.toHaveBeenCalled();

    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    store.getState().clearRecoveryStatus();
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });
});

describe("createSettingsStore storageUnavailable reporting", () => {
  it("reports storageUnavailable on startup when storage is unavailable", () => {
    const unavailableStorage = createMemoryStorage({ unavailable: true });
    const store = createSettingsStore({ storage: unavailableStorage });

    expect(store.getState().storageUnavailable).toBe(true);
    expect(store.getState().locale).toBe(DEFAULT_LOCALE);
  });

  it("reports storageUnavailable when a write fails and keeps in-memory state", () => {
    let shouldFailWrite = false;
    const storeMap = new Map<string, string>();
    const flakySafeStorage: SyncKeyValueStorage = createSafeSyncStorage(() => ({
      getItem: (key) => storeMap.get(key) ?? null,
      setItem: (key, value) => {
        if (shouldFailWrite) throw new Error("quota exceeded");
        storeMap.set(key, value);
      },
      removeItem: (key) => {
        storeMap.delete(key);
      },
    }));

    const store = createSettingsStore({ storage: flakySafeStorage });
    expect(store.getState().storageUnavailable).toBe(false);

    shouldFailWrite = true;
    store.getState().setLocale("ru");

    expect(store.getState().locale).toBe("ru");
    expect(store.getState().storageUnavailable).toBe(true);
  });

  it("increments fxRevision only on FX and displayCurrency changes", () => {
    const store = createSettingsStore({ storage: createMemoryStorage() });
    expect(store.getState().fxRevision).toBe(1);

    store.getState().setLocale("ru");
    expect(store.getState().fxRevision).toBe(1);

    store.getState().setDisplayCurrency("RUB");
    expect(store.getState().fxRevision).toBe(1);

    store.getState().setDisplayCurrency("USD");
    expect(store.getState().fxRevision).toBe(2);

    store.getState().setFxRate("USD", "RUB", 95);
    expect(store.getState().fxRevision).toBe(3);

    store.getState().setFxRate("USD", "RUB", 95);
    expect(store.getState().fxRevision).toBe(3);

    store.getState().resetFxRates();
    expect(store.getState().fxRevision).toBe(4);

    store.getState().resetFxRates();
    expect(store.getState().fxRevision).toBe(4);
  });
});
