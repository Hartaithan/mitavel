import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { PORTFOLIO_STORAGE_KEY } from "@/store/constants/persistence";
import type { CalendarDateClock } from "@/store/models/persistence";
import type {
  DraftDirtyState,
  PersistedPortfolioData,
  PersistedPortfolioEnvelope,
  PortfolioSnapshot,
  PortfolioState,
  PortfolioStoreOptions,
  ReplacePortfolioOptions,
} from "@/store/models/portfolio";
import type { SyncKeyValueStorage } from "@/store/models/storage";
import { migratePortfolioPayload } from "@/store/schema/migrations";
import {
  PORTFOLIO_SCHEMA_VERSION,
  portfolioSnapshotSchema,
} from "@/store/schema/portfolio-schema";
import {
  createClearRecoveryStatus,
  loadPersistedState,
  savePersistedState,
} from "@/store/storage/persistence";
import { syncStorage } from "@/store/storage/sync-storage";
import {
  createDefaultPersistedPortfolioData,
  getTodayCalendarDate,
} from "@/store/utils/portfolio-defaults";
import {
  arePortfolioSnapshotsEqual,
  computeCashFlowDraftStatusById,
  computeDraftDirtyState,
  computeDraftStatusById,
} from "@/store/utils/snapshot-equality";
import type { StoreApi, UseBoundStore } from "zustand";
import { create } from "zustand";

interface Identifiable {
  readonly id: string;
}

interface BalanceOverrideInput {
  readonly instrumentId: string;
  readonly balance: number;
  readonly balanceAnchorDate: CalendarDate;
}

export const DEFAULT_PERSISTENCE_DEBOUNCE_MS = 300;

interface PortfolioStoreRuntime {
  readonly set: StoreApi<PortfolioState>["setState"];
  readonly get: StoreApi<PortfolioState>["getState"];
  readonly storage: SyncKeyValueStorage;
  readonly now: CalendarDateClock;
  readonly persistenceDebounceMs: number;
}

type PortfolioActionSlice = Omit<
  PortfolioState,
  | keyof PersistedPortfolioData
  | keyof DraftDirtyState
  | "draftRevision"
  | "recoveryStatus"
  | "storageUnavailable"
>;

const createDefaultPortfolioEnvelope = (
  now: CalendarDateClock,
): PersistedPortfolioEnvelope => ({
  schemaVersion: PORTFOLIO_SCHEMA_VERSION,
  ...createDefaultPersistedPortfolioData(now()),
});

// validate candidate snapshot and throw RangeError with first issue on failure
const validatePortfolioSnapshot = (
  candidate: PortfolioSnapshot,
): PortfolioSnapshot => {
  const parsed = portfolioSnapshotSchema.safeParse(candidate);
  if (!parsed.success) {
    throw new RangeError(
      parsed.error.issues[0]?.message ?? "Invalid portfolio snapshot",
    );
  }
  return parsed.data;
};

const appendUniqueById = <T extends Identifiable>(
  items: readonly T[],
  nextItem: T,
  entityLabel: string,
): readonly T[] => {
  if (items.some((entry) => entry.id === nextItem.id)) {
    throw new RangeError(`Duplicate ${entityLabel} id: ${nextItem.id}`);
  }
  return [...items, nextItem];
};

const replaceById = <T extends Identifiable>(
  items: readonly T[],
  nextItem: T,
  entityLabel: string,
): readonly T[] => {
  const index = items.findIndex((entry) => entry.id === nextItem.id);
  if (index === -1) {
    throw new RangeError(`Unknown ${entityLabel} id: ${nextItem.id}`);
  }
  return items.map((entry, idx) => (idx === index ? nextItem : entry));
};

const removeById = <T extends Identifiable>(
  items: readonly T[],
  id: string,
): readonly T[] | null => {
  if (!items.some((entry) => entry.id === id)) return null;
  return items.filter((entry) => entry.id !== id);
};

const applyBalanceOverride = (
  instruments: readonly ProjectionInstrument[],
  override: BalanceOverrideInput,
): readonly ProjectionInstrument[] => {
  const index = instruments.findIndex(
    (entry) => entry.id === override.instrumentId,
  );
  if (index === -1) {
    throw new RangeError(`Unknown instrument id: ${override.instrumentId}`);
  }
  return instruments.map((entry, idx) =>
    idx === index
      ? {
          ...entry,
          balance: override.balance,
          balanceAnchorDate: override.balanceAnchorDate,
        }
      : entry,
  );
};

const persistPortfolioEnvelope = (
  storage: SyncKeyValueStorage,
  data: PersistedPortfolioData,
): boolean =>
  savePersistedState({
    storage,
    key: PORTFOLIO_STORAGE_KEY,
    envelope: {
      schemaVersion: PORTFOLIO_SCHEMA_VERSION,
      savedBaseline: data.savedBaseline,
      workingDraft: data.workingDraft,
    },
  }).storageUnavailable;

// recompute only the status map whose collection reference changed
const resolveUpdatedDirtyState = (
  workingDraft: PortfolioSnapshot,
  state: PortfolioState,
): DraftDirtyState => ({
  isDirty: !arePortfolioSnapshotsEqual(workingDraft, state.savedBaseline),
  draftStatusById:
    workingDraft.instruments === state.workingDraft.instruments
      ? state.draftStatusById
      : computeDraftStatusById(workingDraft, state.savedBaseline),
  cashFlowDraftStatusById:
    workingDraft.cashFlowRules === state.workingDraft.cashFlowRules
      ? state.cashFlowDraftStatusById
      : computeCashFlowDraftStatusById(workingDraft, state.savedBaseline),
});

const createPortfolioActions = ({
  set,
  get,
  storage,
  now,
  persistenceDebounceMs,
}: PortfolioStoreRuntime): PortfolioActionSlice => {
  let pendingTimer: ReturnType<typeof setTimeout> | null = null;

  const clearPendingTimer = (): boolean => {
    if (pendingTimer === null) return false;
    clearTimeout(pendingTimer);
    pendingTimer = null;
    return true;
  };

  const persistCurrentState = (): void => {
    const current = get();
    const storageUnavailable = persistPortfolioEnvelope(storage, {
      savedBaseline: current.savedBaseline,
      workingDraft: current.workingDraft,
    });
    if (storageUnavailable !== current.storageUnavailable) {
      set({ storageUnavailable });
    }
  };

  const flushPersistence = (): void => {
    if (!clearPendingTimer()) return;
    persistCurrentState();
  };

  const schedulePersistence = (): void => {
    clearPendingTimer();
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      persistCurrentState();
    }, persistenceDebounceMs);
  };

  // cancel pending debounce, persist synchronously, and update store state
  const commitPersistedData = (data: PersistedPortfolioData): void => {
    clearPendingTimer();
    const storageUnavailable = persistPortfolioEnvelope(storage, data);
    const dirtyState = computeDraftDirtyState(
      data.workingDraft,
      data.savedBaseline,
    );
    set((state) => ({
      savedBaseline: data.savedBaseline,
      workingDraft: data.workingDraft,
      storageUnavailable,
      draftRevision: state.draftRevision + 1,
      ...dirtyState,
    }));
  };

  // validate draft update, update store synchronously, and debounce persistence
  const updateWorkingDraft = (
    buildCandidate: (draft: PortfolioSnapshot) => PortfolioSnapshot | null,
  ): void => {
    const state = get();
    const candidate = buildCandidate(state.workingDraft);
    if (candidate === null) return;
    const validated = validatePortfolioSnapshot(candidate);
    // keep untouched collection references so incremental dirty checks can skip them
    const workingDraft: PortfolioSnapshot = {
      ...validated,
      instruments:
        candidate.instruments === state.workingDraft.instruments
          ? state.workingDraft.instruments
          : validated.instruments,
      cashFlowRules:
        candidate.cashFlowRules === state.workingDraft.cashFlowRules
          ? state.workingDraft.cashFlowRules
          : validated.cashFlowRules,
    };
    const dirtyState = resolveUpdatedDirtyState(workingDraft, state);
    set({
      workingDraft,
      draftRevision: state.draftRevision + 1,
      ...dirtyState,
    });
    schedulePersistence();
  };

  return {
    clearRecoveryStatus: createClearRecoveryStatus(get, set),
    flushPersistence,
    saveDraftAsBaseline: () => {
      const state = get();
      if (!state.isDirty) {
        flushPersistence();
        return;
      }
      commitPersistedData({
        savedBaseline: state.workingDraft,
        workingDraft: state.workingDraft,
      });
    },
    revertDraftToBaseline: () => {
      const state = get();
      if (!state.isDirty) {
        flushPersistence();
        return;
      }
      commitPersistedData({
        savedBaseline: state.savedBaseline,
        workingDraft: state.savedBaseline,
      });
    },
    addInstrument: (instrument) =>
      updateWorkingDraft((draft) => ({
        ...draft,
        instruments: appendUniqueById(
          draft.instruments,
          instrument,
          "instrument",
        ),
      })),
    updateInstrument: (instrument) =>
      updateWorkingDraft((draft) => ({
        ...draft,
        instruments: replaceById(draft.instruments, instrument, "instrument"),
      })),
    removeInstrument: (instrumentId) =>
      updateWorkingDraft((draft) => {
        const instruments = removeById(draft.instruments, instrumentId);
        return instruments === null ? null : { ...draft, instruments };
      }),
    overrideInstrumentBalance: (instrumentId, balance, balanceAnchorDate) =>
      updateWorkingDraft((draft) => ({
        ...draft,
        instruments: applyBalanceOverride(draft.instruments, {
          instrumentId,
          balance,
          balanceAnchorDate,
        }),
      })),
    addCashFlowRule: (rule) =>
      updateWorkingDraft((draft) => ({
        ...draft,
        cashFlowRules: appendUniqueById(
          draft.cashFlowRules,
          rule,
          "cash-flow rule",
        ),
      })),
    updateCashFlowRule: (rule) =>
      updateWorkingDraft((draft) => ({
        ...draft,
        cashFlowRules: replaceById(draft.cashFlowRules, rule, "cash-flow rule"),
      })),
    removeCashFlowRule: (ruleId) =>
      updateWorkingDraft((draft) => {
        const cashFlowRules = removeById(draft.cashFlowRules, ruleId);
        return cashFlowRules === null ? null : { ...draft, cashFlowRules };
      }),
    setCalculationAnchorDate: (calculationAnchorDate) =>
      updateWorkingDraft((draft) => {
        if (draft.calculationAnchorDate === calculationAnchorDate) return null;
        return { ...draft, calculationAnchorDate };
      }),
    setHorizonMonths: (horizonMonths) =>
      updateWorkingDraft((draft) => {
        if (draft.horizonMonths === horizonMonths) return null;
        return { ...draft, horizonMonths };
      }),
    replacePortfolio: (
      snapshot: PortfolioSnapshot,
      options?: ReplacePortfolioOptions,
    ) => {
      const validated = validatePortfolioSnapshot(snapshot);
      const savedBaseline =
        options?.commitAsBaseline === true ? validated : get().savedBaseline;
      commitPersistedData({
        savedBaseline,
        workingDraft: validated,
      });
    },
    resetPortfolio: () =>
      commitPersistedData(createDefaultPersistedPortfolioData(now())),
  };
};

// hydrate baseline and working draft synchronously and bind write-through actions
export const createPortfolioStore = (
  options: PortfolioStoreOptions = {},
): UseBoundStore<StoreApi<PortfolioState>> => {
  const storage = options.storage ?? syncStorage;
  const now = options.now ?? getTodayCalendarDate;
  const persistenceDebounceMs = Math.max(
    0,
    options.persistenceDebounceMs ?? DEFAULT_PERSISTENCE_DEBOUNCE_MS,
  );
  const initial = loadPersistedState({
    storage,
    key: PORTFOLIO_STORAGE_KEY,
    migrate: migratePortfolioPayload,
    createDefault: () => createDefaultPortfolioEnvelope(now),
  });
  const initialDirtyState = computeDraftDirtyState(
    initial.data.workingDraft,
    initial.data.savedBaseline,
  );

  return create<PortfolioState>()((set, get) => ({
    savedBaseline: initial.data.savedBaseline,
    workingDraft: initial.data.workingDraft,
    ...initialDirtyState,
    draftRevision: 1,
    recoveryStatus: initial.recoveryStatus,
    storageUnavailable: initial.storageUnavailable,
    ...createPortfolioActions({
      set,
      get,
      storage,
      now,
      persistenceDebounceMs,
    }),
  }));
};

export const usePortfolioStore = createPortfolioStore();

export const flushPortfolioPersistence = (): void =>
  usePortfolioStore.getState().flushPersistence();
