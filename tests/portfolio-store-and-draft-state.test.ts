/// <reference types="node" />
import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import { runPortfolioProjection } from "@/features/projection-engine/engine/portfolio-projection";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type { PortfolioProjectionResult } from "@/features/projection-engine/models/portfolio-projection";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import type { Locale } from "@/i18n/models/locale";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import {
  DEFAULT_HORIZON_MONTHS,
  PORTFOLIO_STORAGE_KEY,
  RECOVERY_STATUS_NONE,
  SETTINGS_STORAGE_KEY,
} from "@/store/constants/persistence";
import type { PersistenceFallbackReason } from "@/store/models/migrations";
import type {
  PortfolioSnapshot,
  PortfolioState,
} from "@/store/models/portfolio";
import type { SettingsState } from "@/store/models/settings";
import type { SyncKeyValueStorage } from "@/store/models/storage";
import { createPortfolioStore } from "@/store/portfolio";
import { PORTFOLIO_SCHEMA_VERSION } from "@/store/schema/portfolio-schema";
import { SETTINGS_SCHEMA_VERSION } from "@/store/schema/settings-schema";
import { createSettingsStore } from "@/store/settings";
import { getBackupStorageKey } from "@/store/storage/persistence";
import { createMemoryStorage } from "@/store/storage/sync-storage-core";
import { arePortfolioSnapshotsEqual } from "@/store/utils/snapshot-equality";
import { readdirSync, readFileSync } from "fs";
import path from "path";
import { cwd } from "process";
import type { StoreApi, UseBoundStore } from "zustand";
import {
  CANONICAL_ANCHOR_DATE,
  CANONICAL_DISPLAY_CURRENCY,
  CANONICAL_FX_RATES,
  CANONICAL_HORIZON_MONTHS,
  createCanonicalPortfolioInput,
  createCanonicalPortfolioInstruments,
} from "./fixtures/canonical-portfolio";
import { createTermDeposit } from "./fixtures/instruments";

type PortfolioStore = UseBoundStore<StoreApi<PortfolioState>>;
type SettingsStore = UseBoundStore<StoreApi<SettingsState>>;

interface PortfolioRecoveryCase {
  readonly label: string;
  readonly rawPayload: string;
  readonly expectedReason: PersistenceFallbackReason;
}

interface SettingsRecoveryCase {
  readonly label: string;
  readonly rawPayload: string;
  readonly expectedLocale: Locale;
  readonly expectedDisplayCurrency: CurrencyCode;
  readonly expectedFxRates: FxRateTable;
  readonly expectedReason: PersistenceFallbackReason;
}

interface ImportViolation {
  readonly filePath: string;
  readonly specifier: string;
}

const FIXED_TODAY: CalendarDate = "2026-10-01";
const PORTFOLIO_BACKUP_KEY = getBackupStorageKey(PORTFOLIO_STORAGE_KEY);
const SETTINGS_BACKUP_KEY = getBackupStorageKey(SETTINGS_STORAGE_KEY);

const createCanonicalSnapshot = (): PortfolioSnapshot => ({
  instruments: createCanonicalPortfolioInstruments(),
  cashFlowRules: [],
  calculationAnchorDate: CANONICAL_ANCHOR_DATE,
  horizonMonths: CANONICAL_HORIZON_MONTHS,
});

const createTestPortfolioStore = (
  storage: SyncKeyValueStorage,
): PortfolioStore => createPortfolioStore({ storage, now: () => FIXED_TODAY });

const isPortfolioDirty = (store: PortfolioStore): boolean =>
  store.getState().isDirty;

const requireInstrument = (
  snapshot: PortfolioSnapshot,
  id: string,
): ProjectionInstrument => {
  const instrument = snapshot.instruments.find((item) => item.id === id);
  if (instrument === undefined) {
    throw new Error(`Expected instrument "${id}" in snapshot`);
  }
  return instrument;
};

const createExplicitUndefinedSnapshot = (): PortfolioSnapshot => {
  const depWithExplicitUndefined = createTermDeposit({
    id: "dep-explicit-undefined",
    name: undefined,
    startDate: "2026-01-01",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2027-01-01",
    maturityAction: undefined,
  });
  const depWithOmittedOptionals = createTermDeposit({
    id: "dep-omitted",
    startDate: "2026-02-01",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2027-02-01",
  });
  const ruleOne: CashFlowRule = {
    id: "rule-1",
    name: undefined,
    direction: "contribution",
    targetInstrumentId: "dep-explicit-undefined",
    amount: 1_000,
    schedule: { kind: "one_off", date: "2026-10-10" },
  };
  const ruleTwo: CashFlowRule = {
    id: "rule-2",
    direction: "contribution",
    targetInstrumentId: "dep-omitted",
    amount: 2_000,
    schedule: { kind: "one_off", date: "2026-10-15" },
  };

  return {
    instruments: [depWithExplicitUndefined, depWithOmittedOptionals],
    cashFlowRules: [ruleOne, ruleTwo],
    calculationAnchorDate: FIXED_TODAY,
    horizonMonths: DEFAULT_HORIZON_MONTHS,
  };
};

const runProjectionFromStores = (
  portfolioStore: PortfolioStore,
  settingsStore: SettingsStore,
): PortfolioProjectionResult => {
  const draft = portfolioStore.getState().workingDraft;
  const settings = settingsStore.getState();
  return runPortfolioProjection({
    ...draft,
    displayCurrency: settings.displayCurrency,
    fxRates: settings.fxRates,
  });
};

const collectTypeScriptFiles = (dirPath: string): readonly string[] => {
  const entries = readdirSync(dirPath, { withFileTypes: true });
  const collected: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      collected.push(...collectTypeScriptFiles(fullPath));
      continue;
    }
    if (entry.isFile() && /\.(?:ts|tsx)$/.test(entry.name)) {
      collected.push(fullPath);
    }
  }

  return collected.sort();
};

const extractModuleSpecifiers = (source: string): readonly string[] => {
  const patterns: readonly RegExp[] = [
    /(?:^|[\n;])\s*(?:import|export)\s+(?:type\s+)?(?:[^{};]*\{[^}]*\}[^{};]*|[^;{}]*)\s+from\s+["']([^"']+)["']/g,
    /(?:^|[\n;])\s*import\s+["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  const specifiers: string[] = [];

  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const specifier = match[1];
      if (specifier !== undefined) {
        specifiers.push(specifier);
      }
    }
  }

  return specifiers;
};

const FORBIDDEN_PACKAGE_PREFIXES: readonly string[] = [
  "zod",
  "zustand",
  "expo-sqlite",
  "react",
  "react-native",
  "@/store",
];

const isForbiddenEngineImport = (specifier: string): boolean => {
  const matchesPackage = FORBIDDEN_PACKAGE_PREFIXES.some(
    (prefix) => specifier === prefix || specifier.startsWith(`${prefix}/`),
  );
  if (matchesPackage) return true;
  return /(?:^|\/)src\/store(?:\/|$)/.test(specifier);
};

describe("canonical multi-currency portfolio persistence and restart rehydration", () => {
  it("persists modified workingDraft and unchanged savedBaseline synchronously across restart with isDirty true", () => {
    const storage = createMemoryStorage();
    const store1 = createTestPortfolioStore(storage);
    const canonical = createCanonicalSnapshot();

    store1.getState().replacePortfolio(canonical, { commitAsBaseline: true });
    expect(isPortfolioDirty(store1)).toBe(false);

    const bankA = requireInstrument(canonical, "bank-a-deposit");

    const topUpRule: CashFlowRule = {
      id: "monthly-top-up",
      direction: "contribution",
      targetInstrumentId: "bank-e-savings",
      amount: 15_000,
      schedule: {
        kind: "recurring",
        cadence: "monthly",
        startDate: "2026-10-05",
        dayOfMonth: 5,
      },
    };

    store1.getState().updateInstrument({ ...bankA, annualRate: 0.15 });
    store1
      .getState()
      .overrideInstrumentBalance("bank-e-savings", 75_000, "2026-10-01");
    store1.getState().addCashFlowRule(topUpRule);
    store1.getState().setHorizonMonths(24);
    store1.getState().flushPersistence();

    expect(isPortfolioDirty(store1)).toBe(true);
    const modifiedDraft = store1.getState().workingDraft;

    const store2 = createTestPortfolioStore(storage);
    expect(store2.getState().recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    expect(store2.getState().savedBaseline).toEqual(canonical);
    expect(store2.getState().workingDraft).toEqual(modifiedDraft);
    expect(isPortfolioDirty(store2)).toBe(true);
  });

  it("persists saveDraftAsBaseline across restart rehydration", () => {
    const storage = createMemoryStorage();
    const store1 = createTestPortfolioStore(storage);
    const canonical = createCanonicalSnapshot();

    store1.getState().replacePortfolio(canonical, { commitAsBaseline: true });
    store1.getState().setHorizonMonths(24);
    store1
      .getState()
      .overrideInstrumentBalance("bank-a-deposit", 1_200_000, "2026-10-01");
    store1.getState().flushPersistence();

    const store2 = createTestPortfolioStore(storage);
    expect(isPortfolioDirty(store2)).toBe(true);

    store2.getState().saveDraftAsBaseline();
    expect(isPortfolioDirty(store2)).toBe(false);

    const store3 = createTestPortfolioStore(storage);
    expect(isPortfolioDirty(store3)).toBe(false);
    expect(store3.getState().savedBaseline.horizonMonths).toBe(24);
    expect(store3.getState().workingDraft.horizonMonths).toBe(24);
    expect(
      requireInstrument(store3.getState().savedBaseline, "bank-a-deposit")
        .balance,
    ).toBe(1_200_000);
  });

  it("persists revertDraftToBaseline across restart rehydration", () => {
    const storage = createMemoryStorage();
    const store1 = createTestPortfolioStore(storage);
    const canonical = createCanonicalSnapshot();

    store1.getState().replacePortfolio(canonical, { commitAsBaseline: true });
    store1.getState().setHorizonMonths(36);
    store1.getState().flushPersistence();

    const store2 = createTestPortfolioStore(storage);
    expect(isPortfolioDirty(store2)).toBe(true);
    expect(store2.getState().workingDraft.horizonMonths).toBe(36);
    expect(store2.getState().savedBaseline.horizonMonths).toBe(
      CANONICAL_HORIZON_MONTHS,
    );

    store2.getState().revertDraftToBaseline();
    expect(isPortfolioDirty(store2)).toBe(false);

    const store3 = createTestPortfolioStore(storage);
    expect(isPortfolioDirty(store3)).toBe(false);
    expect(store3.getState().workingDraft.horizonMonths).toBe(
      CANONICAL_HORIZON_MONTHS,
    );
    expect(store3.getState().savedBaseline.horizonMonths).toBe(
      CANONICAL_HORIZON_MONTHS,
    );
  });

  it("keeps isDirty stable across restart when optional properties are explicitly undefined", () => {
    const storage = createMemoryStorage();
    const store1 = createTestPortfolioStore(storage);
    const snapshotWithExplicitUndefined = createExplicitUndefinedSnapshot();

    store1.getState().replacePortfolio(snapshotWithExplicitUndefined, {
      commitAsBaseline: true,
    });
    expect(isPortfolioDirty(store1)).toBe(false);

    const store2 = createTestPortfolioStore(storage);
    expect(isPortfolioDirty(store2)).toBe(false);
    expect(
      arePortfolioSnapshotsEqual(
        store2.getState().workingDraft,
        snapshotWithExplicitUndefined,
      ),
    ).toBe(true);

    store2.getState().replacePortfolio(snapshotWithExplicitUndefined);
    expect(isPortfolioDirty(store2)).toBe(false);
  });

  it("detects array order changes in instruments and cashFlowRules across restart", () => {
    const storage = createMemoryStorage();
    const store1 = createTestPortfolioStore(storage);
    const snapshot = createExplicitUndefinedSnapshot();

    store1.getState().replacePortfolio(snapshot, { commitAsBaseline: true });
    store1.getState().replacePortfolio({
      ...snapshot,
      instruments: [...snapshot.instruments].reverse(),
    });
    expect(isPortfolioDirty(store1)).toBe(true);

    const store2 = createTestPortfolioStore(storage);
    expect(isPortfolioDirty(store2)).toBe(true);

    store2.getState().revertDraftToBaseline();
    expect(isPortfolioDirty(store2)).toBe(false);

    store2.getState().replacePortfolio({
      ...snapshot,
      cashFlowRules: [...snapshot.cashFlowRules].reverse(),
    });
    expect(isPortfolioDirty(store2)).toBe(true);

    const store3 = createTestPortfolioStore(storage);
    expect(isPortfolioDirty(store3)).toBe(true);
  });
});

describe("direct workingDraft and persisted settings execution through runPortfolioProjection", () => {
  it("runs runPortfolioProjection from workingDraft and persisted settings matching canonical output before and after restart", () => {
    const storage = createMemoryStorage();
    const portfolioStore1 = createTestPortfolioStore(storage);
    const settingsStore1 = createSettingsStore({ storage });
    const canonical = createCanonicalSnapshot();

    portfolioStore1
      .getState()
      .replacePortfolio(canonical, { commitAsBaseline: true });

    expect(settingsStore1.getState().displayCurrency).toBe(
      CANONICAL_DISPLAY_CURRENCY,
    );
    expect(settingsStore1.getState().fxRates).toEqual(CANONICAL_FX_RATES);

    const referenceOutput = runPortfolioProjection(
      createCanonicalPortfolioInput(),
    );
    const beforeRestartOutput = runProjectionFromStores(
      portfolioStore1,
      settingsStore1,
    );
    expect(beforeRestartOutput).toEqual(referenceOutput);
    expect(beforeRestartOutput.warnings).toEqual([]);

    const portfolioStore2 = createTestPortfolioStore(storage);
    const settingsStore2 = createSettingsStore({ storage });
    const afterRestartOutput = runProjectionFromStores(
      portfolioStore2,
      settingsStore2,
    );
    expect(afterRestartOutput).toEqual(referenceOutput);

    settingsStore2.getState().setLocale("ru");
    settingsStore2.getState().setDisplayCurrency("USD");
    settingsStore2.getState().setFxRate("USD", "RUB", 95);

    const portfolioStore3 = createTestPortfolioStore(storage);
    const settingsStore3 = createSettingsStore({ storage });

    expect(settingsStore3.getState().locale).toBe("ru");
    expect(settingsStore3.getState().displayCurrency).toBe("USD");
    expect(settingsStore3.getState().fxRates).toEqual({
      baseCurrency: "USD",
      rates: { USD: 1, RUB: 95 },
    });

    const updatedSettingsOutput = runProjectionFromStores(
      portfolioStore3,
      settingsStore3,
    );
    const expectedUpdatedOutput = runPortfolioProjection({
      ...createCanonicalPortfolioInput(),
      displayCurrency: "USD",
      fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: 95 } },
    });

    expect(updatedSettingsOutput).toEqual(expectedUpdatedOutput);
    expect(updatedSettingsOutput.displayCurrency).toBe("USD");
    expect(
      updatedSettingsOutput.openingSnapshot.metrics.inDisplayCurrency
        .totalCapital,
    ).not.toBe(
      beforeRestartOutput.openingSnapshot.metrics.inDisplayCurrency
        .totalCapital,
    );
  });

  it("changes projection output deterministically on live workingDraft edits while keeping savedBaseline unchanged", () => {
    const storage = createMemoryStorage();
    const portfolioStore = createTestPortfolioStore(storage);
    const settingsStore = createSettingsStore({ storage });
    const canonical = createCanonicalSnapshot();

    portfolioStore
      .getState()
      .replacePortfolio(canonical, { commitAsBaseline: true });

    const baselineOutput = runProjectionFromStores(
      portfolioStore,
      settingsStore,
    );
    const bankA = requireInstrument(canonical, "bank-a-deposit");
    const overriddenBalance = 2_000_000;
    const expectedOpeningCapital =
      baselineOutput.openingSnapshot.metrics.inDisplayCurrency.totalCapital +
      (overriddenBalance - bankA.balance);

    portfolioStore
      .getState()
      .overrideInstrumentBalance(
        "bank-a-deposit",
        overriddenBalance,
        "2026-10-01",
      );
    portfolioStore.getState().addCashFlowRule({
      id: "what-if-savings",
      direction: "contribution",
      targetInstrumentId: "bank-e-savings",
      amount: 25_000,
      schedule: {
        kind: "recurring",
        cadence: "monthly",
        startDate: "2026-10-15",
        dayOfMonth: 15,
      },
    });

    expect(portfolioStore.getState().savedBaseline).toEqual(canonical);
    expect(isPortfolioDirty(portfolioStore)).toBe(true);
    portfolioStore.getState().flushPersistence();

    const whatIfRun1 = runProjectionFromStores(portfolioStore, settingsStore);
    const whatIfRun2 = runProjectionFromStores(portfolioStore, settingsStore);

    expect(whatIfRun1).toEqual(whatIfRun2);
    expect(
      whatIfRun1.openingSnapshot.metrics.inDisplayCurrency.totalCapital,
    ).toBe(expectedOpeningCapital);
    expect(
      whatIfRun1.totals.inDisplayCurrency.endingCapital.total,
    ).toBeGreaterThan(
      baselineOutput.totals.inDisplayCurrency.endingCapital.total,
    );

    const portfolioRestarted = createTestPortfolioStore(storage);
    const settingsRestarted = createSettingsStore({ storage });
    expect(portfolioRestarted.getState().savedBaseline).toEqual(canonical);
    expect(
      runProjectionFromStores(portfolioRestarted, settingsRestarted),
    ).toEqual(whatIfRun1);
  });
});

describe("corrupted storage backup creation and recovery", () => {
  const portfolioRecoveryCases: readonly PortfolioRecoveryCase[] = [
    {
      label: "malformed JSON",
      rawPayload: "{corrupt-portfolio",
      expectedReason: "corrupt_json",
    },
    {
      label: "schema-invalid payload",
      rawPayload: JSON.stringify({
        schemaVersion: PORTFOLIO_SCHEMA_VERSION,
        savedBaseline: { invalid: true },
        workingDraft: {},
      }),
      expectedReason: "schema_invalid",
    },
    {
      label: "unsupported future schemaVersion",
      rawPayload: JSON.stringify({
        schemaVersion: PORTFOLIO_SCHEMA_VERSION + 10,
        savedBaseline: createCanonicalSnapshot(),
        workingDraft: createCanonicalSnapshot(),
      }),
      expectedReason: "unsupported_version",
    },
  ];

  it.each(portfolioRecoveryCases)(
    "recovers portfolio store from $label with backup creation and status reset",
    ({ rawPayload, expectedReason }) => {
      const storage = createMemoryStorage();
      storage.setItem(PORTFOLIO_STORAGE_KEY, rawPayload);

      const store = createTestPortfolioStore(storage);
      const state = store.getState();

      expect(storage.getItem(PORTFOLIO_BACKUP_KEY)).toBe(rawPayload);
      expect(storage.getItem(PORTFOLIO_STORAGE_KEY)).toBe(rawPayload);
      expect(state.savedBaseline).toEqual({
        instruments: [],
        cashFlowRules: [],
        calculationAnchorDate: FIXED_TODAY,
        horizonMonths: DEFAULT_HORIZON_MONTHS,
      });
      expect(state.workingDraft).toEqual(state.savedBaseline);
      expect(state.recoveryStatus).toEqual({
        kind: "recovered",
        reason: expectedReason,
        backupCreated: true,
      });

      store.getState().clearRecoveryStatus();
      expect(store.getState().recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    },
  );

  it.each(portfolioRecoveryCases)(
    "preserves existing portfolio backup when recovering from $label",
    ({ rawPayload, expectedReason }) => {
      const storage = createMemoryStorage();
      const existingBackup = "existing-portfolio-backup";
      storage.setItem(PORTFOLIO_BACKUP_KEY, existingBackup);
      storage.setItem(PORTFOLIO_STORAGE_KEY, rawPayload);

      const store = createTestPortfolioStore(storage);
      expect(storage.getItem(PORTFOLIO_BACKUP_KEY)).toBe(existingBackup);
      expect(storage.getItem(PORTFOLIO_STORAGE_KEY)).toBe(rawPayload);
      expect(store.getState().recoveryStatus).toEqual({
        kind: "recovered",
        reason: expectedReason,
        backupCreated: false,
      });
    },
  );

  const settingsRecoveryCases: readonly SettingsRecoveryCase[] = [
    {
      label: "invalid FX rates (partial recovery)",
      rawPayload: JSON.stringify({
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        locale: "ru",
        displayCurrency: "USD",
        fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: -25 } },
      }),
      expectedLocale: "ru",
      expectedDisplayCurrency: "USD",
      expectedFxRates: DEFAULT_FX_RATES,
      expectedReason: "fx_rates_invalid",
    },
    {
      label: "malformed JSON (full recovery)",
      rawPayload: "{broken-settings",
      expectedLocale: DEFAULT_LOCALE,
      expectedDisplayCurrency: DEFAULT_DISPLAY_CURRENCY,
      expectedFxRates: DEFAULT_FX_RATES,
      expectedReason: "corrupt_json",
    },
    {
      label: "unsupported future schemaVersion (full recovery)",
      rawPayload: JSON.stringify({
        schemaVersion: SETTINGS_SCHEMA_VERSION + 99,
        locale: "ru",
        displayCurrency: "USD",
        fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: 110 } },
      }),
      expectedLocale: DEFAULT_LOCALE,
      expectedDisplayCurrency: DEFAULT_DISPLAY_CURRENCY,
      expectedFxRates: DEFAULT_FX_RATES,
      expectedReason: "unsupported_version",
    },
  ];

  it.each(settingsRecoveryCases)(
    "recovers settings store from $label with backup preservation",
    ({
      rawPayload,
      expectedLocale,
      expectedDisplayCurrency,
      expectedFxRates,
      expectedReason,
    }) => {
      const storage = createMemoryStorage();
      storage.setItem(SETTINGS_STORAGE_KEY, rawPayload);

      const store = createSettingsStore({ storage });
      const state = store.getState();

      expect(state.locale).toBe(expectedLocale);
      expect(state.displayCurrency).toBe(expectedDisplayCurrency);
      expect(state.fxRates).toEqual(expectedFxRates);
      expect(storage.getItem(SETTINGS_BACKUP_KEY)).toBe(rawPayload);
      expect(storage.getItem(SETTINGS_STORAGE_KEY)).toBe(rawPayload);
      expect(state.recoveryStatus).toEqual({
        kind: "recovered",
        reason: expectedReason,
        backupCreated: true,
      });

      store.getState().clearRecoveryStatus();
      expect(store.getState().recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    },
  );
});

describe("pure projection-engine import boundary", () => {
  it("contains zero zod, zustand, expo-sqlite, react, react-native, or store imports across all projection-engine files", () => {
    const engineDir = path.resolve(cwd(), "src/features/projection-engine");
    const files = collectTypeScriptFiles(engineDir);
    const violations: ImportViolation[] = [];

    expect(files.length).toBeGreaterThan(0);

    for (const filePath of files) {
      const source = readFileSync(filePath, "utf8");
      const specifiers = extractModuleSpecifiers(source);

      for (const specifier of specifiers) {
        if (isForbiddenEngineImport(specifier)) {
          violations.push({
            filePath: path.relative(cwd(), filePath),
            specifier,
          });
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
