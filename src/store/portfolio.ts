import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { PORTFOLIO_STORAGE_KEY } from "@/store/constants/persistence";
import type { CalendarDateClock } from "@/store/models/persistence";
import type {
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
import { arePortfolioSnapshotsEqual } from "@/store/utils/snapshot-equality";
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

interface PortfolioStoreRuntime {
  readonly set: StoreApi<PortfolioState>["setState"];
  readonly get: StoreApi<PortfolioState>["getState"];
  readonly storage: SyncKeyValueStorage;
  readonly now: CalendarDateClock;
}

type PortfolioActionSlice = Omit<
  PortfolioState,
  keyof PersistedPortfolioData | "recoveryStatus" | "storageUnavailable"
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

const createPortfolioActions = ({
  set,
  get,
  storage,
  now,
}: PortfolioStoreRuntime): PortfolioActionSlice => {
  // serialize and persist envelope synchronously, then update store state
  const commitPersistedData = (data: PersistedPortfolioData): void => {
    const { storageUnavailable } = savePersistedState({
      storage,
      key: PORTFOLIO_STORAGE_KEY,
      envelope: {
        schemaVersion: PORTFOLIO_SCHEMA_VERSION,
        savedBaseline: data.savedBaseline,
        workingDraft: data.workingDraft,
      },
    });
    set({
      savedBaseline: data.savedBaseline,
      workingDraft: data.workingDraft,
      storageUnavailable,
    });
  };

  // validate draft update, preserve unchanged array references, and persist
  const updateWorkingDraft = (
    buildCandidate: (draft: PortfolioSnapshot) => PortfolioSnapshot | null,
  ): void => {
    const state = get();
    const candidate = buildCandidate(state.workingDraft);
    if (candidate === null) return;
    const validated = validatePortfolioSnapshot(candidate);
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
    commitPersistedData({
      savedBaseline: state.savedBaseline,
      workingDraft,
    });
  };

  return {
    clearRecoveryStatus: createClearRecoveryStatus(get, set),
    saveDraftAsBaseline: () => {
      const state = get();
      if (arePortfolioSnapshotsEqual(state.workingDraft, state.savedBaseline)) {
        return;
      }
      commitPersistedData({
        savedBaseline: state.workingDraft,
        workingDraft: state.workingDraft,
      });
    },
    revertDraftToBaseline: () => {
      const state = get();
      if (arePortfolioSnapshotsEqual(state.workingDraft, state.savedBaseline)) {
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
  const initial = loadPersistedState({
    storage,
    key: PORTFOLIO_STORAGE_KEY,
    migrate: migratePortfolioPayload,
    createDefault: () => createDefaultPortfolioEnvelope(now),
  });

  return create<PortfolioState>()((set, get) => ({
    savedBaseline: initial.data.savedBaseline,
    workingDraft: initial.data.workingDraft,
    recoveryStatus: initial.recoveryStatus,
    storageUnavailable: initial.storageUnavailable,
    ...createPortfolioActions({ set, get, storage, now }),
  }));
};

export const usePortfolioStore = createPortfolioStore();
