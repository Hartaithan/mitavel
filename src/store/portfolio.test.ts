import {
  DEFAULT_HORIZON_MONTHS,
  PORTFOLIO_STORAGE_KEY,
  RECOVERY_STATUS_NONE,
} from "@/store/constants/persistence";
import type {
  PortfolioSnapshot,
  PortfolioState,
  PortfolioStoreOptions,
} from "@/store/models/portfolio";
import type { SyncKeyValueStorage } from "@/store/models/storage";
import {
  createPortfolioStore,
  DEFAULT_PERSISTENCE_DEBOUNCE_MS,
  flushPortfolioPersistence,
  usePortfolioStore,
} from "@/store/portfolio";
import { PORTFOLIO_SCHEMA_VERSION } from "@/store/schema/portfolio-schema";
import { getBackupStorageKey } from "@/store/storage/persistence";
import { createMemoryStorage } from "@/store/storage/sync-storage-core";
import type { StoreApi, UseBoundStore } from "zustand";
import {
  CANONICAL_ANCHOR_DATE,
  CANONICAL_HORIZON_MONTHS,
  createCanonicalPortfolioInstruments,
} from "../../tests/fixtures/canonical-portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../tests/fixtures/instruments";

const FIXED_TODAY = "2026-10-01" as const;

interface InstrumentedStorage {
  readonly storage: SyncKeyValueStorage;
  readonly getSetCalls: () => number;
  readonly resetSetCalls: () => void;
}

const createInstrumentedStorage = (
  base: SyncKeyValueStorage = createMemoryStorage(),
): InstrumentedStorage => {
  let setCalls = 0;
  return {
    storage: {
      getItem: (key) => base.getItem(key),
      setItem: (key, value) => {
        setCalls += 1;
        base.setItem(key, value);
      },
      removeItem: (key) => base.removeItem(key),
      isUnavailable: () => base.isUnavailable(),
    },
    getSetCalls: () => setCalls,
    resetSetCalls: () => {
      setCalls = 0;
    },
  };
};

const createCanonicalSnapshot = (): PortfolioSnapshot => ({
  instruments: createCanonicalPortfolioInstruments(),
  cashFlowRules: [],
  calculationAnchorDate: CANONICAL_ANCHOR_DATE,
  horizonMonths: CANONICAL_HORIZON_MONTHS,
});

const createdStores: UseBoundStore<StoreApi<PortfolioState>>[] = [];

const createTestStore = (
  storage: SyncKeyValueStorage = createMemoryStorage(),
  options: Omit<PortfolioStoreOptions, "storage" | "now"> = {},
): UseBoundStore<StoreApi<PortfolioState>> => {
  const store = createPortfolioStore({
    storage,
    now: () => FIXED_TODAY,
    ...options,
  });
  createdStores.push(store);
  return store;
};

afterEach(() => {
  while (createdStores.length > 0) {
    createdStores.pop()?.getState().flushPersistence();
  }
  flushPortfolioPersistence();
  jest.useRealTimers();
});

describe("createPortfolioStore hydration, persistence, and recovery", () => {
  it("hydrates default empty baseline and draft with injectable clock", () => {
    const storage = createMemoryStorage();
    const store = createTestStore(storage);
    const state = store.getState();

    expect(state.savedBaseline).toEqual({
      instruments: [],
      cashFlowRules: [],
      calculationAnchorDate: FIXED_TODAY,
      horizonMonths: DEFAULT_HORIZON_MONTHS,
    });
    expect(state.workingDraft).toEqual(state.savedBaseline);
    expect(state.isDirty).toBe(false);
    expect(state.draftStatusById).toEqual({});
    expect(state.cashFlowDraftStatusById).toEqual({});
    expect(state.recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    expect(state.storageUnavailable).toBe(false);
    expect(usePortfolioStore.getState().workingDraft.horizonMonths).toBe(
      DEFAULT_HORIZON_MONTHS,
    );
  });

  it("persists dirty workingDraft and unchanged savedBaseline across store restart", () => {
    const sharedStorage = createMemoryStorage();
    const firstStore = createTestStore(sharedStorage);
    const deposit = createTermDeposit({
      id: "dep-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-01-01",
    });

    const baselineRule = {
      id: "rule-1",
      direction: "contribution" as const,
      targetInstrumentId: "dep-1",
      amount: 10_000,
      schedule: { kind: "one_off" as const, date: "2026-11-01" as const },
    };
    const addedRule = {
      id: "rule-2",
      direction: "contribution" as const,
      targetInstrumentId: "dep-1",
      amount: 5_000,
      schedule: { kind: "one_off" as const, date: "2026-12-01" as const },
    };

    firstStore.getState().addInstrument(deposit);
    firstStore.getState().addCashFlowRule(baselineRule);
    firstStore.getState().saveDraftAsBaseline();
    firstStore.getState().updateInstrument({ ...deposit, annualRate: 0.15 });
    firstStore
      .getState()
      .updateCashFlowRule({ ...baselineRule, amount: 15_000 });
    firstStore.getState().addCashFlowRule(addedRule);
    firstStore.getState().flushPersistence();

    const rehydrated = createTestStore(sharedStorage);
    expect(rehydrated.getState().savedBaseline.instruments[0]?.annualRate).toBe(
      0.12,
    );
    expect(rehydrated.getState().workingDraft.instruments[0]?.annualRate).toBe(
      0.15,
    );
    expect(rehydrated.getState().isDirty).toBe(true);
    expect(rehydrated.getState().draftStatusById).toEqual({
      "dep-1": "edited",
    });
    expect(rehydrated.getState().cashFlowDraftStatusById).toEqual({
      "rule-1": "edited",
      "rule-2": "new",
    });
    expect(rehydrated.getState().recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
  });

  it("recovers from corrupted storage, creates backup, and handles clearRecoveryStatus", () => {
    const rawCorrupt = "{broken-json";
    const baseStorage = createMemoryStorage();
    baseStorage.setItem(PORTFOLIO_STORAGE_KEY, rawCorrupt);
    const instrumented = createInstrumentedStorage(baseStorage);

    const store = createTestStore(instrumented.storage);
    expect(store.getState().recoveryStatus).toEqual({
      kind: "recovered",
      reason: "corrupt_json",
      backupCreated: true,
    });
    expect(
      baseStorage.getItem(getBackupStorageKey(PORTFOLIO_STORAGE_KEY)),
    ).toBe(rawCorrupt);
    expect(baseStorage.getItem(PORTFOLIO_STORAGE_KEY)).toBe(rawCorrupt);

    instrumented.resetSetCalls();
    const listener = jest.fn();
    store.subscribe(listener);

    store.getState().clearRecoveryStatus();
    expect(store.getState().recoveryStatus).toEqual(RECOVERY_STATUS_NONE);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(instrumented.getSetCalls()).toBe(0);

    store.getState().clearRecoveryStatus();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(instrumented.getSetCalls()).toBe(0);
  });

  it("reports storageUnavailable on failing write while keeping state in memory", () => {
    const failingStorage: SyncKeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota exceeded");
      },
      removeItem: () => {},
      isUnavailable: () => false,
    };

    const store = createTestStore(failingStorage);
    expect(store.getState().storageUnavailable).toBe(false);

    store.getState().setHorizonMonths(24);
    expect(store.getState().workingDraft.horizonMonths).toBe(24);
    store.getState().flushPersistence();
    expect(store.getState().storageUnavailable).toBe(true);
  });
});

describe("draft lifecycle and equality stability", () => {
  it("commits baseline and reverts future edits, no-oping when clean", () => {
    const instrumented = createInstrumentedStorage();
    const store = createTestStore(instrumented.storage);
    const listener = jest.fn();
    store.subscribe(listener);

    instrumented.resetSetCalls();
    store.getState().saveDraftAsBaseline();
    store.getState().revertDraftToBaseline();
    expect(listener).not.toHaveBeenCalled();
    expect(instrumented.getSetCalls()).toBe(0);

    store.getState().setHorizonMonths(36);
    expect(store.getState().workingDraft.horizonMonths).toBe(36);
    expect(store.getState().savedBaseline.horizonMonths).toBe(
      DEFAULT_HORIZON_MONTHS,
    );

    store.getState().saveDraftAsBaseline();
    expect(store.getState().savedBaseline.horizonMonths).toBe(36);

    store.getState().setHorizonMonths(48);
    expect(store.getState().workingDraft.horizonMonths).toBe(48);
    store.getState().revertDraftToBaseline();
    expect(store.getState().workingDraft.horizonMonths).toBe(36);
    expect(store.getState().savedBaseline.horizonMonths).toBe(36);
  });

  it("treats saveDraftAsBaseline as a no-op across JSON round-trip with explicit undefined optional fields", () => {
    const sharedStorage = createMemoryStorage();
    const firstStore = createTestStore(sharedStorage);
    const baselineWithUndefined: PortfolioSnapshot = {
      instruments: [
        createTermDeposit({
          id: "dep-1",
          name: undefined,
          startDate: "2026-01-01",
          balanceAnchorDate: "2026-10-01",
          maturityDate: "2027-01-01",
          maturityAction: undefined,
        }),
      ],
      cashFlowRules: [],
      calculationAnchorDate: FIXED_TODAY,
      horizonMonths: DEFAULT_HORIZON_MONTHS,
    };

    firstStore
      .getState()
      .replacePortfolio(baselineWithUndefined, { commitAsBaseline: true });

    const instrumented = createInstrumentedStorage(sharedStorage);
    const rehydrated = createTestStore(instrumented.storage);
    const listener = jest.fn();
    rehydrated.subscribe(listener);
    instrumented.resetSetCalls();

    rehydrated.getState().saveDraftAsBaseline();
    expect(listener).not.toHaveBeenCalled();
    expect(instrumented.getSetCalls()).toBe(0);
  });
});

describe("instrument CRUD and force balance override", () => {
  it("supports add, full-replacement update (including kind change), and remove", () => {
    const instrumented = createInstrumentedStorage();
    const store = createTestStore(instrumented.storage);
    const deposit = createTermDeposit({
      id: "inst-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-01-01",
    });

    store.getState().addInstrument(deposit);
    expect(store.getState().workingDraft.instruments).toEqual([deposit]);
    expect(store.getState().savedBaseline.instruments).toEqual([]);

    const replacedAsSavings = createSavingsAccount({
      id: "inst-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    store.getState().updateInstrument(replacedAsSavings);
    expect(store.getState().workingDraft.instruments).toEqual([
      replacedAsSavings,
    ]);

    const listener = jest.fn();
    store.subscribe(listener);
    instrumented.resetSetCalls();
    store.getState().removeInstrument("unknown-id");
    expect(listener).not.toHaveBeenCalled();
    expect(instrumented.getSetCalls()).toBe(0);

    store.getState().removeInstrument("inst-1");
    expect(store.getState().workingDraft.instruments).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(instrumented.getSetCalls()).toBe(0);

    store.getState().flushPersistence();
    expect(instrumented.getSetCalls()).toBe(1);
  });

  it("applies valid balance overrides and rejects invalid instrument mutations without mutating state", () => {
    const instrumented = createInstrumentedStorage();
    const store = createTestStore(instrumented.storage);
    const deposit = createTermDeposit({
      id: "dep-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-06-01",
      maturityDate: "2027-01-01",
    });
    store.getState().addInstrument(deposit);

    store.getState().overrideInstrumentBalance("dep-1", 250_000, "2026-09-15");
    expect(store.getState().workingDraft.instruments[0]).toMatchObject({
      balance: 250_000,
      balanceAnchorDate: "2026-09-15",
    });
    expect(store.getState().savedBaseline.instruments).toEqual([]);

    const snapshotBefore = store.getState().workingDraft;
    instrumented.resetSetCalls();

    expect(() => store.getState().addInstrument(deposit)).toThrow(RangeError);
    expect(() =>
      store
        .getState()
        .updateInstrument(createSavingsAccount({ id: "missing-id" })),
    ).toThrow(RangeError);
    expect(() =>
      store
        .getState()
        .overrideInstrumentBalance("missing-id", 100, "2026-09-15"),
    ).toThrow(RangeError);
    expect(() =>
      store.getState().overrideInstrumentBalance("dep-1", -1, "2026-09-15"),
    ).toThrow(RangeError);
    expect(() =>
      store
        .getState()
        .overrideInstrumentBalance("dep-1", Number.NaN, "2026-09-15"),
    ).toThrow(RangeError);
    expect(() =>
      store.getState().overrideInstrumentBalance("dep-1", 100, "2026-10-02"),
    ).toThrow(RangeError);
    expect(() =>
      store.getState().overrideInstrumentBalance("dep-1", 100, "2025-12-31"),
    ).toThrow(RangeError);

    expect(store.getState().workingDraft).toBe(snapshotBefore);
    expect(instrumented.getSetCalls()).toBe(0);
    store.getState().flushPersistence();
  });
});

describe("cash-flow rules, projection parameters, replacePortfolio, and resetPortfolio", () => {
  it("manages cash-flow rules and rejects invalid edits without mutating state", () => {
    const instrumented = createInstrumentedStorage();
    const store = createTestStore(instrumented.storage);
    const rule = {
      id: "rule-1",
      direction: "contribution" as const,
      targetInstrumentId: "sav-1",
      amount: 10_000,
      schedule: {
        kind: "recurring" as const,
        cadence: "monthly" as const,
        startDate: "2026-10-01" as const,
        dayOfMonth: 5,
      },
    };

    store.getState().addCashFlowRule(rule);
    expect(store.getState().workingDraft.cashFlowRules).toEqual([rule]);

    const updatedRule = { ...rule, amount: 15_000 };
    store.getState().updateCashFlowRule(updatedRule);
    expect(store.getState().workingDraft.cashFlowRules).toEqual([updatedRule]);

    instrumented.resetSetCalls();
    store.getState().removeCashFlowRule("unknown-rule");
    expect(instrumented.getSetCalls()).toBe(0);

    expect(() => store.getState().addCashFlowRule(updatedRule)).toThrow(
      RangeError,
    );
    expect(() =>
      store.getState().updateCashFlowRule({ ...updatedRule, id: "unknown" }),
    ).toThrow(RangeError);
    expect(instrumented.getSetCalls()).toBe(0);

    store.getState().removeCashFlowRule("rule-1");
    expect(store.getState().workingDraft.cashFlowRules).toEqual([]);
    store.getState().flushPersistence();
  });

  it("validates calculationAnchorDate and horizonMonths against invariants", () => {
    const instrumented = createInstrumentedStorage();
    const store = createTestStore(instrumented.storage);
    const deposit = createTermDeposit({
      id: "dep-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-09-01",
      maturityDate: "2027-01-01",
    });
    store.getState().addInstrument(deposit);

    store.getState().setCalculationAnchorDate("2026-09-15");
    store.getState().setHorizonMonths(24);
    expect(store.getState().workingDraft.calculationAnchorDate).toBe(
      "2026-09-15",
    );
    expect(store.getState().workingDraft.horizonMonths).toBe(24);

    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);
    instrumented.resetSetCalls();

    store.getState().setCalculationAnchorDate("2026-09-15");
    store.getState().setHorizonMonths(24);
    expect(listener).not.toHaveBeenCalled();
    expect(instrumented.getSetCalls()).toBe(0);

    unsubscribe();

    expect(() =>
      store.getState().setCalculationAnchorDate("2026-08-31"),
    ).toThrow(RangeError);
    expect(() =>
      store
        .getState()
        .setCalculationAnchorDate("2026-02-29" as typeof FIXED_TODAY),
    ).toThrow(RangeError);
    expect(() => store.getState().setHorizonMonths(0)).toThrow(RangeError);
    expect(() => store.getState().setHorizonMonths(121)).toThrow(RangeError);
    expect(() => store.getState().setHorizonMonths(12.5)).toThrow(RangeError);

    expect(store.getState().workingDraft.calculationAnchorDate).toBe(
      "2026-09-15",
    );
    expect(store.getState().workingDraft.horizonMonths).toBe(24);
    store.getState().flushPersistence();
  });

  it("supports replacePortfolio (draft vs committed baseline) and resetPortfolio", () => {
    const storage = createMemoryStorage();
    const store = createTestStore(storage);
    const canonical = createCanonicalSnapshot();

    store.getState().replacePortfolio(canonical);
    expect(store.getState().workingDraft).toEqual(canonical);
    expect(store.getState().savedBaseline.instruments).toEqual([]);

    store.getState().replacePortfolio(canonical, { commitAsBaseline: true });
    expect(store.getState().savedBaseline).toEqual(canonical);
    expect(store.getState().workingDraft).toEqual(canonical);

    expect(() =>
      store.getState().replacePortfolio({ ...canonical, horizonMonths: 0 }),
    ).toThrow(RangeError);
    expect(store.getState().workingDraft).toEqual(canonical);

    store.getState().resetPortfolio();
    expect(store.getState().savedBaseline).toEqual({
      instruments: [],
      cashFlowRules: [],
      calculationAnchorDate: FIXED_TODAY,
      horizonMonths: DEFAULT_HORIZON_MONTHS,
    });
    expect(store.getState().workingDraft).toEqual(
      store.getState().savedBaseline,
    );

    const persistedRaw = storage.getItem(PORTFOLIO_STORAGE_KEY);
    expect(persistedRaw).not.toBeNull();
    expect(JSON.parse(persistedRaw ?? "{}").schemaVersion).toBe(
      PORTFOLIO_SCHEMA_VERSION,
    );
  });
});

describe("precomputed dirty state and debounced persistence", () => {
  it("updates isDirty and draftStatusById synchronously across all mutations", () => {
    const store = createTestStore();
    const deposit = createTermDeposit({
      id: "dep-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-01-01",
    });
    const savings = createSavingsAccount({
      id: "sav-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });

    store.getState().replacePortfolio(
      {
        instruments: [deposit, savings],
        cashFlowRules: [],
        calculationAnchorDate: FIXED_TODAY,
        horizonMonths: DEFAULT_HORIZON_MONTHS,
      },
      { commitAsBaseline: true },
    );
    expect(store.getState().isDirty).toBe(false);
    expect(store.getState().draftStatusById).toEqual({
      "dep-1": "unchanged",
      "sav-1": "unchanged",
    });

    const newSavings = createSavingsAccount({
      id: "sav-2",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    store.getState().addInstrument(newSavings);
    store.getState().overrideInstrumentBalance("dep-1", 300_000, "2026-10-01");
    expect(store.getState().isDirty).toBe(true);
    expect(store.getState().draftStatusById).toEqual({
      "dep-1": "edited",
      "sav-1": "unchanged",
      "sav-2": "new",
    });

    store.getState().saveDraftAsBaseline();
    expect(store.getState().isDirty).toBe(false);
    expect(store.getState().draftStatusById).toEqual({
      "dep-1": "unchanged",
      "sav-1": "unchanged",
      "sav-2": "unchanged",
    });

    store.getState().removeInstrument("sav-2");
    expect(store.getState().isDirty).toBe(true);
    expect(store.getState().draftStatusById).toEqual({
      "dep-1": "unchanged",
      "sav-1": "unchanged",
    });

    store.getState().revertDraftToBaseline();
    expect(store.getState().isDirty).toBe(false);
    expect(store.getState().draftStatusById).toEqual({
      "dep-1": "unchanged",
      "sav-1": "unchanged",
      "sav-2": "unchanged",
    });

    store.getState().setHorizonMonths(36);
    expect(store.getState().isDirty).toBe(true);
    expect(store.getState().draftStatusById).toEqual({
      "dep-1": "unchanged",
      "sav-1": "unchanged",
      "sav-2": "unchanged",
    });

    store.getState().resetPortfolio();
    expect(store.getState().isDirty).toBe(false);
    expect(store.getState().draftStatusById).toEqual({});
    expect(store.getState().cashFlowDraftStatusById).toEqual({});
  });

  it("updates cashFlowDraftStatusById synchronously and preserves unchanged status map references", () => {
    const store = createTestStore();
    const savings = createSavingsAccount({
      id: "sav-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    const baseRule = {
      id: "rule-1",
      direction: "contribution" as const,
      targetInstrumentId: "sav-1",
      amount: 10_000,
      schedule: { kind: "one_off" as const, date: "2026-11-01" as const },
    };
    const untouchedRule = {
      id: "rule-2",
      direction: "withdrawal" as const,
      targetInstrumentId: "sav-1",
      amount: 2_000,
      schedule: { kind: "one_off" as const, date: "2026-12-01" as const },
    };
    const addedRule = {
      id: "rule-3",
      direction: "contribution" as const,
      targetInstrumentId: "sav-1",
      amount: 5_000,
      schedule: { kind: "one_off" as const, date: "2027-01-01" as const },
    };

    store.getState().replacePortfolio(
      {
        instruments: [savings],
        cashFlowRules: [baseRule, untouchedRule],
        calculationAnchorDate: FIXED_TODAY,
        horizonMonths: DEFAULT_HORIZON_MONTHS,
      },
      { commitAsBaseline: true },
    );

    const initialInstrumentMap = store.getState().draftStatusById;
    expect(store.getState().cashFlowDraftStatusById).toEqual({
      "rule-1": "unchanged",
      "rule-2": "unchanged",
    });

    store.getState().addCashFlowRule(addedRule);
    store.getState().updateCashFlowRule({ ...baseRule, amount: 12_000 });
    expect(store.getState().isDirty).toBe(true);
    expect(store.getState().cashFlowDraftStatusById).toEqual({
      "rule-1": "edited",
      "rule-2": "unchanged",
      "rule-3": "new",
    });
    expect(store.getState().draftStatusById).toBe(initialInstrumentMap);

    const editedCashFlowMap = store.getState().cashFlowDraftStatusById;
    store.getState().setHorizonMonths(36);
    expect(store.getState().draftStatusById).toBe(initialInstrumentMap);
    expect(store.getState().cashFlowDraftStatusById).toBe(editedCashFlowMap);

    store.getState().overrideInstrumentBalance("sav-1", 80_000, "2026-10-01");
    expect(store.getState().cashFlowDraftStatusById).toBe(editedCashFlowMap);
    expect(store.getState().draftStatusById).toEqual({ "sav-1": "edited" });

    store.getState().saveDraftAsBaseline();
    expect(store.getState().isDirty).toBe(false);
    expect(store.getState().cashFlowDraftStatusById).toEqual({
      "rule-1": "unchanged",
      "rule-2": "unchanged",
      "rule-3": "unchanged",
    });

    store.getState().removeCashFlowRule("rule-3");
    expect(store.getState().isDirty).toBe(true);
    expect(store.getState().cashFlowDraftStatusById).toEqual({
      "rule-1": "unchanged",
      "rule-2": "unchanged",
    });

    store.getState().revertDraftToBaseline();
    expect(store.getState().isDirty).toBe(false);
    expect(store.getState().cashFlowDraftStatusById).toEqual({
      "rule-1": "unchanged",
      "rule-2": "unchanged",
      "rule-3": "unchanged",
    });

    store.getState().updateCashFlowRule({ ...baseRule, amount: 15_000 });
    expect(store.getState().cashFlowDraftStatusById["rule-1"]).toBe("edited");
    store.getState().updateCashFlowRule({ ...baseRule, amount: 12_000 });
    expect(store.getState().isDirty).toBe(false);
    expect(store.getState().cashFlowDraftStatusById["rule-1"]).toBe(
      "unchanged",
    );
  });

  it("coalesces rapid workingDraft mutations into a single debounced write", () => {
    jest.useFakeTimers();
    const instrumented = createInstrumentedStorage();
    const store = createTestStore(instrumented.storage);

    const savings = createSavingsAccount({
      id: "sav-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    store.getState().addInstrument(savings);
    jest.advanceTimersByTime(DEFAULT_PERSISTENCE_DEBOUNCE_MS - 1);
    store.getState().overrideInstrumentBalance("sav-1", 120_000, "2026-10-01");
    store.getState().setHorizonMonths(24);
    expect(instrumented.getSetCalls()).toBe(0);

    jest.advanceTimersByTime(DEFAULT_PERSISTENCE_DEBOUNCE_MS - 1);
    expect(instrumented.getSetCalls()).toBe(0);

    jest.advanceTimersByTime(1);
    expect(instrumented.getSetCalls()).toBe(1);

    const rehydrated = createTestStore(instrumented.storage);
    expect(rehydrated.getState().workingDraft.horizonMonths).toBe(24);
    expect(rehydrated.getState().workingDraft.instruments[0]?.balance).toBe(
      120_000,
    );
  });

  it("supports custom persistenceDebounceMs and explicit flushPersistence", () => {
    jest.useFakeTimers();
    const instrumented = createInstrumentedStorage();
    const store = createTestStore(instrumented.storage, {
      persistenceDebounceMs: 50,
    });

    store.getState().flushPersistence();
    expect(instrumented.getSetCalls()).toBe(0);

    store.getState().setHorizonMonths(30);
    expect(instrumented.getSetCalls()).toBe(0);

    store.getState().flushPersistence();
    expect(instrumented.getSetCalls()).toBe(1);

    jest.advanceTimersByTime(100);
    expect(instrumented.getSetCalls()).toBe(1);

    store.getState().setHorizonMonths(42);
    jest.advanceTimersByTime(50);
    expect(instrumented.getSetCalls()).toBe(2);
  });

  it("cancels pending debounced writes on lifecycle transitions and flushes when manually reverted", () => {
    jest.useFakeTimers();
    const instrumented = createInstrumentedStorage();
    const store = createTestStore(instrumented.storage);

    store.getState().setHorizonMonths(24);
    expect(instrumented.getSetCalls()).toBe(0);
    store.getState().saveDraftAsBaseline();
    expect(instrumented.getSetCalls()).toBe(1);
    jest.advanceTimersByTime(DEFAULT_PERSISTENCE_DEBOUNCE_MS);
    expect(instrumented.getSetCalls()).toBe(1);

    store.getState().setHorizonMonths(36);
    store.getState().revertDraftToBaseline();
    expect(instrumented.getSetCalls()).toBe(2);
    jest.advanceTimersByTime(DEFAULT_PERSISTENCE_DEBOUNCE_MS);
    expect(instrumented.getSetCalls()).toBe(2);

    store.getState().setHorizonMonths(48);
    store.getState().setHorizonMonths(24);
    expect(store.getState().isDirty).toBe(false);
    expect(instrumented.getSetCalls()).toBe(2);

    store.getState().saveDraftAsBaseline();
    expect(instrumented.getSetCalls()).toBe(3);
    jest.advanceTimersByTime(DEFAULT_PERSISTENCE_DEBOUNCE_MS);
    expect(instrumented.getSetCalls()).toBe(3);

    store.getState().setHorizonMonths(60);
    store.getState().replacePortfolio(createCanonicalSnapshot());
    expect(instrumented.getSetCalls()).toBe(4);
    jest.advanceTimersByTime(DEFAULT_PERSISTENCE_DEBOUNCE_MS);
    expect(instrumented.getSetCalls()).toBe(4);

    store.getState().setHorizonMonths(12);
    store.getState().resetPortfolio();
    expect(instrumented.getSetCalls()).toBe(5);
    jest.advanceTimersByTime(DEFAULT_PERSISTENCE_DEBOUNCE_MS);
    expect(instrumented.getSetCalls()).toBe(5);
  });

  it("flushes singleton usePortfolioStore via flushPortfolioPersistence", () => {
    jest.useFakeTimers();
    usePortfolioStore.getState().setHorizonMonths(30);
    flushPortfolioPersistence();
    jest.advanceTimersByTime(DEFAULT_PERSISTENCE_DEBOUNCE_MS);
    expect(usePortfolioStore.getState().workingDraft.horizonMonths).toBe(30);
  });

  it("increments draftRevision on every accepted mutation and ignores no-op actions", () => {
    const store = createTestStore();
    expect(store.getState().draftRevision).toBe(1);

    // no-ops do not increment draftRevision
    store.getState().saveDraftAsBaseline();
    store.getState().revertDraftToBaseline();
    store.getState().removeInstrument("missing-id");
    store.getState().removeCashFlowRule("missing-rule");
    store.getState().setHorizonMonths(DEFAULT_HORIZON_MONTHS);
    store.getState().setCalculationAnchorDate(FIXED_TODAY);
    store.getState().clearRecoveryStatus();
    store.getState().flushPersistence();
    expect(store.getState().draftRevision).toBe(1);

    const savings = createSavingsAccount({ id: "sav-1" });
    store.getState().addInstrument(savings);
    expect(store.getState().draftRevision).toBe(2);

    store.getState().setHorizonMonths(36);
    expect(store.getState().draftRevision).toBe(3);

    store.getState().saveDraftAsBaseline();
    expect(store.getState().draftRevision).toBe(4);
    expect(store.getState().isDirty).toBe(false);
    expect(store.getState().draftStatusById["sav-1"]).toBe("unchanged");

    store.getState().updateInstrument({ ...savings, name: "Updated" });
    expect(store.getState().draftRevision).toBe(5);

    store.getState().revertDraftToBaseline();
    expect(store.getState().draftRevision).toBe(6);

    store.getState().replacePortfolio(createCanonicalSnapshot());
    expect(store.getState().draftRevision).toBe(7);

    store.getState().resetPortfolio();
    expect(store.getState().draftRevision).toBe(8);
  });
});
