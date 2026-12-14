import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import {
  PORTFOLIO_STORAGE_KEY,
  type PersistedEnvelope,
  type PersistedPortfolioEnvelope,
  RECOVERY_STATUS_NONE,
  SETTINGS_STORAGE_KEY,
  createDefaultPersistedPortfolioData,
  getBackupStorageKey,
  getTodayCalendarDate,
} from "@/store/models";
import { loadPersistedState, savePersistedState } from "@/store/persistence";
import {
  type MigrationFallbackReason,
  type MigrationRegistry,
  createSchemaValidator,
  migratePortfolioPayload,
  migrateSettingsPayload,
  runVersionedMigration,
} from "@/store/schema/migrations";
import { PORTFOLIO_SCHEMA_VERSION } from "@/store/schema/portfolio-schema";
import {
  type PersistedSettingsEnvelope,
  SETTINGS_SCHEMA_VERSION,
} from "@/store/schema/settings-schema";
import {
  type SyncKeyValueStorage,
  createMemoryStorage,
  createSafeSyncStorage,
} from "@/store/storage/sync-storage-core";
import { z } from "zod";
import { CANONICAL_ANCHOR_DATE } from "../../tests/fixtures/canonical-portfolio";

interface TestV2Envelope extends PersistedEnvelope {
  readonly schemaVersion: 2;
  readonly label: string;
}

const testV2Schema = z.object({
  schemaVersion: z.literal(2),
  label: z.string().min(1),
}) satisfies z.ZodType<TestV2Envelope>;

const testV2Migrations: MigrationRegistry = {
  1: (payload) => ({
    schemaVersion: 2,
    label: typeof payload.title === "string" ? payload.title : "migrated",
  }),
};

const validateTestV2 = createSchemaValidator(testV2Schema);

const migrateTestV2 = (rawJson: string) =>
  runVersionedMigration({
    rawJson,
    currentVersion: 2,
    migrations: testV2Migrations,
    validate: validateTestV2,
  });

const createDefaultTestV2 = (): TestV2Envelope => ({
  schemaVersion: 2,
  label: "default",
});

const createDefaultPortfolioEnvelope = (): PersistedPortfolioEnvelope => ({
  schemaVersion: PORTFOLIO_SCHEMA_VERSION,
  ...createDefaultPersistedPortfolioData(CANONICAL_ANCHOR_DATE),
});

interface FallbackCase {
  readonly raw: string;
  readonly reason: MigrationFallbackReason;
}

const FALLBACK_CASES: readonly FallbackCase[] = [
  { raw: "{broken-json", reason: "corrupt_json" },
  {
    raw: JSON.stringify({ schemaVersion: 2, label: "" }),
    reason: "schema_invalid",
  },
  {
    raw: JSON.stringify({ schemaVersion: 99, label: "future" }),
    reason: "unsupported_version",
  },
  {
    raw: JSON.stringify({ schemaVersion: 1, label: "gap" }),
    reason: "missing_migration",
  },
];

const createDefaultSettingsEnvelope = (): PersistedSettingsEnvelope => ({
  schemaVersion: SETTINGS_SCHEMA_VERSION,
  locale: DEFAULT_LOCALE,
  displayCurrency: DEFAULT_DISPLAY_CURRENCY,
  fxRates: DEFAULT_FX_RATES,
});

interface FailingStorageOptions {
  readonly throwOnGet?: boolean;
  readonly throwOnSet?: boolean;
  readonly unavailable?: boolean;
}

const createFailingStorage = (
  initialEntries: Readonly<Record<string, string>>,
  options: FailingStorageOptions = {},
): SyncKeyValueStorage => {
  const map = new Map<string, string>(Object.entries(initialEntries));
  return {
    getItem: (key) => {
      if (options.throwOnGet) throw new Error("read failed");
      return map.get(key) ?? null;
    },
    setItem: (key, value) => {
      if (options.throwOnSet) throw new Error("write failed");
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
    isUnavailable: () => options.unavailable ?? false,
  };
};

describe("getTodayCalendarDate", () => {
  it("returns a valid CalendarDate string", () => {
    const today = getTodayCalendarDate();
    expect(isValidCalendarDate(today)).toBe(true);
  });
});

describe("savePersistedState", () => {
  it("writes serialized envelope and reports storageUnavailable: false on healthy storage", () => {
    const storage = createMemoryStorage();
    const envelope = createDefaultPortfolioEnvelope();

    const result = savePersistedState({
      storage,
      key: PORTFOLIO_STORAGE_KEY,
      envelope,
    });

    expect(result).toEqual({ storageUnavailable: false });
    expect(storage.getItem(PORTFOLIO_STORAGE_KEY)).toBe(
      JSON.stringify(envelope),
    );
  });

  it("reports storageUnavailable: true when storage throws or degrades to unavailable", () => {
    const throwingStorage = createFailingStorage({}, { throwOnSet: true });
    expect(
      savePersistedState({
        storage: throwingStorage,
        key: PORTFOLIO_STORAGE_KEY,
        envelope: createDefaultPortfolioEnvelope(),
      }),
    ).toEqual({ storageUnavailable: true });

    const safeFailingStorage = createSafeSyncStorage(() => ({
      getItem: () => null,
      setItem: () => {
        throw new Error("disk full");
      },
      removeItem: () => undefined,
    }));
    expect(
      savePersistedState({
        storage: safeFailingStorage,
        key: PORTFOLIO_STORAGE_KEY,
        envelope: createDefaultPortfolioEnvelope(),
      }),
    ).toEqual({ storageUnavailable: true });
  });
});

describe("loadPersistedState", () => {
  it("returns default state with recoveryStatus none and writes nothing on empty storage", () => {
    const storage = createMemoryStorage();
    const defaultEnvelope = createDefaultPortfolioEnvelope();

    const loaded = loadPersistedState({
      storage,
      key: PORTFOLIO_STORAGE_KEY,
      migrate: migratePortfolioPayload,
      createDefault: () => defaultEnvelope,
    });

    expect(loaded).toEqual({
      data: defaultEnvelope,
      recoveryStatus: RECOVERY_STATUS_NONE,
      storageUnavailable: false,
    });
    expect(storage.getItem(PORTFOLIO_STORAGE_KEY)).toBeNull();
    expect(
      storage.getItem(getBackupStorageKey(PORTFOLIO_STORAGE_KEY)),
    ).toBeNull();
  });

  it("loads valid current-version payload without creating backup or rewriting primary key", () => {
    const storage = createMemoryStorage();
    const envelope = createDefaultPortfolioEnvelope();
    const raw = JSON.stringify(envelope);
    storage.setItem(PORTFOLIO_STORAGE_KEY, raw);

    const setItemSpy = jest.spyOn(storage, "setItem");

    const loaded = loadPersistedState({
      storage,
      key: PORTFOLIO_STORAGE_KEY,
      migrate: migratePortfolioPayload,
      createDefault: createDefaultPortfolioEnvelope,
    });

    expect(loaded).toEqual({
      data: envelope,
      recoveryStatus: RECOVERY_STATUS_NONE,
      storageUnavailable: false,
    });
    expect(setItemSpy).not.toHaveBeenCalled();
    expect(
      storage.getItem(getBackupStorageKey(PORTFOLIO_STORAGE_KEY)),
    ).toBeNull();
  });

  it("backs up pre-migration payload, writes migrated state, and loads cleanly afterwards", () => {
    const storage = createMemoryStorage();
    const key = "mitavel.test";
    const backupKey = getBackupStorageKey(key);
    const rawV1 = JSON.stringify({ schemaVersion: 1, title: "saved-v1" });
    storage.setItem(key, rawV1);

    const firstLoad = loadPersistedState({
      storage,
      key,
      migrate: migrateTestV2,
      createDefault: createDefaultTestV2,
    });

    expect(firstLoad).toEqual({
      data: { schemaVersion: 2, label: "saved-v1" },
      recoveryStatus: { kind: "migrated", fromVersion: 1, toVersion: 2 },
      storageUnavailable: false,
    });
    expect(storage.getItem(backupKey)).toBe(rawV1);
    expect(storage.getItem(key)).toBe(
      JSON.stringify({ schemaVersion: 2, label: "saved-v1" }),
    );

    const secondLoad = loadPersistedState({
      storage,
      key,
      migrate: migrateTestV2,
      createDefault: createDefaultTestV2,
    });

    expect(secondLoad).toEqual({
      data: { schemaVersion: 2, label: "saved-v1" },
      recoveryStatus: RECOVERY_STATUS_NONE,
      storageUnavailable: false,
    });
    expect(storage.getItem(backupKey)).toBe(rawV1);
  });

  it("keeps migrated data in memory and flags storageUnavailable when migration write fails", () => {
    const key = "mitavel.test";
    const rawV1 = JSON.stringify({ schemaVersion: 1, title: "v1-data" });
    const storage = createFailingStorage(
      { [key]: rawV1 },
      { throwOnSet: true },
    );

    const loaded = loadPersistedState({
      storage,
      key,
      migrate: migrateTestV2,
      createDefault: createDefaultTestV2,
    });

    expect(loaded).toEqual({
      data: { schemaVersion: 2, label: "v1-data" },
      recoveryStatus: { kind: "migrated", fromVersion: 1, toVersion: 2 },
      storageUnavailable: true,
    });
  });

  it("creates backup without overwriting primary key on all full fallback reasons", () => {
    for (const testCase of FALLBACK_CASES) {
      const storage = createMemoryStorage();
      const key = "mitavel.test";
      const backupKey = getBackupStorageKey(key);
      storage.setItem(key, testCase.raw);

      const loaded = loadPersistedState({
        storage,
        key,
        migrate: (raw) =>
          runVersionedMigration({
            rawJson: raw,
            currentVersion: 2,
            migrations: {},
            validate: validateTestV2,
          }),
        createDefault: createDefaultTestV2,
      });

      expect(loaded).toEqual({
        data: createDefaultTestV2(),
        recoveryStatus: {
          kind: "recovered",
          reason: testCase.reason,
          backupCreated: true,
        },
        storageUnavailable: false,
      });
      expect(storage.getItem(backupKey)).toBe(testCase.raw);
      expect(storage.getItem(key)).toBe(testCase.raw);
    }
  });

  it("does not overwrite an existing backup on subsequent fallback and reports backupCreated: false", () => {
    const storage = createMemoryStorage();
    const backupKey = getBackupStorageKey(PORTFOLIO_STORAGE_KEY);
    const originalBackup = '{"schemaVersion":1,"preserved":true}';
    const newCorruptRaw = "{new-corrupt";

    storage.setItem(backupKey, originalBackup);
    storage.setItem(PORTFOLIO_STORAGE_KEY, newCorruptRaw);

    const loaded = loadPersistedState({
      storage,
      key: PORTFOLIO_STORAGE_KEY,
      migrate: migratePortfolioPayload,
      createDefault: createDefaultPortfolioEnvelope,
    });

    expect(loaded).toEqual({
      data: createDefaultPortfolioEnvelope(),
      recoveryStatus: {
        kind: "recovered",
        reason: "corrupt_json",
        backupCreated: false,
      },
      storageUnavailable: false,
    });
    expect(storage.getItem(backupKey)).toBe(originalBackup);
    expect(storage.getItem(PORTFOLIO_STORAGE_KEY)).toBe(newCorruptRaw);
  });

  it("preserves partial recovery data, backs up raw string, and leaves primary key untouched", () => {
    const storage = createMemoryStorage();
    const rawSettings = JSON.stringify({
      schemaVersion: SETTINGS_SCHEMA_VERSION,
      locale: "ru",
      displayCurrency: "USD",
      fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: -10 } },
    });
    storage.setItem(SETTINGS_STORAGE_KEY, rawSettings);

    const loaded = loadPersistedState({
      storage,
      key: SETTINGS_STORAGE_KEY,
      migrate: migrateSettingsPayload,
      createDefault: createDefaultSettingsEnvelope,
    });

    expect(loaded).toEqual({
      data: {
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        locale: "ru",
        displayCurrency: "USD",
        fxRates: createDefaultSettingsEnvelope().fxRates,
      },
      recoveryStatus: {
        kind: "recovered",
        reason: "fx_rates_invalid",
        backupCreated: true,
      },
      storageUnavailable: false,
    });
    expect(storage.getItem(getBackupStorageKey(SETTINGS_STORAGE_KEY))).toBe(
      rawSettings,
    );
    expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBe(rawSettings);
  });

  it("degrades without throwing when storage fails on read or write", () => {
    const throwingReadStorage = createFailingStorage({}, { throwOnGet: true });
    expect(
      loadPersistedState({
        storage: throwingReadStorage,
        key: PORTFOLIO_STORAGE_KEY,
        migrate: migratePortfolioPayload,
        createDefault: createDefaultPortfolioEnvelope,
      }),
    ).toEqual({
      data: createDefaultPortfolioEnvelope(),
      recoveryStatus: RECOVERY_STATUS_NONE,
      storageUnavailable: true,
    });

    const unavailableSafeStorage = createSafeSyncStorage(() => null);
    expect(
      loadPersistedState({
        storage: unavailableSafeStorage,
        key: PORTFOLIO_STORAGE_KEY,
        migrate: migratePortfolioPayload,
        createDefault: createDefaultPortfolioEnvelope,
      }),
    ).toEqual({
      data: createDefaultPortfolioEnvelope(),
      recoveryStatus: RECOVERY_STATUS_NONE,
      storageUnavailable: true,
    });

    const writeFailSafeStorage = createSafeSyncStorage(() => ({
      getItem: (key) => (key === PORTFOLIO_STORAGE_KEY ? "{bad" : null),
      setItem: () => {
        throw new Error("write denied");
      },
      removeItem: () => undefined,
    }));
    expect(
      loadPersistedState({
        storage: writeFailSafeStorage,
        key: PORTFOLIO_STORAGE_KEY,
        migrate: migratePortfolioPayload,
        createDefault: createDefaultPortfolioEnvelope,
      }),
    ).toEqual({
      data: createDefaultPortfolioEnvelope(),
      recoveryStatus: {
        kind: "recovered",
        reason: "corrupt_json",
        backupCreated: false,
      },
      storageUnavailable: true,
    });
  });
});
