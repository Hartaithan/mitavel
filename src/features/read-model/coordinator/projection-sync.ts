import type {
  ReadModelMeta,
  ReadModelRepository,
} from "@/database/models/repository";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import type {
  ProjectionSync,
  RunProjectionFn,
} from "@/features/read-model/models/coordinator";
import type { ReadModelStatusState } from "@/features/read-model/models/status";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import type {
  PortfolioSnapshot,
  PortfolioState,
} from "@/store/models/portfolio";
import type { SettingsState } from "@/store/models/settings";
import { computeSimulationHash } from "@/store/utils/snapshot-hash";
import { areFxRateTablesEqual } from "@/utils/fx-rates";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type { StoreApi } from "zustand";

export const READ_MODEL_HORIZON_MONTHS = 120;

interface ProjectionSyncDeps {
  readonly repository: ReadModelRepository;
  readonly queryClient: QueryClient;
  readonly portfolioStore: StoreApi<PortfolioState>;
  readonly settingsStore: StoreApi<SettingsState>;
  readonly statusStore: StoreApi<ReadModelStatusState>;
  readonly runProjection: RunProjectionFn;
  readonly engineVersion: number;
  readonly isStopped: () => boolean;
}

interface MutableSyncCache {
  initialized: boolean;
  simHash: string | null;
  displayCurrency: CurrencyCode | null;
  fxRates: FxRateTable | null;
}

const nowMs = (): number =>
  typeof performance !== "undefined" ? performance.now() : Date.now();

// compare stored fx snapshot against current settings
const hasFxChanged = (
  cache: MutableSyncCache,
  displayCurrency: CurrencyCode,
  fxRates: FxRateTable,
): boolean => {
  if (cache.displayCurrency !== displayCurrency) return true;
  if (cache.fxRates === null) return true;
  return !areFxRateTablesEqual(cache.fxRates, fxRates);
};

// check whether materialized metadata matches current draft hash, engine version, and horizon
const isCachedMetaValid = (
  meta: ReadModelMeta | null,
  simHash: string,
  engineVersion: number,
): boolean =>
  meta !== null &&
  meta.simHash === simHash &&
  meta.engineVersion === engineVersion &&
  meta.maxComputedMonths === READ_MODEL_HORIZON_MONTHS;

// mark read model ready and invalidate affected tanstack query keys
const completeAndInvalidate = async (
  deps: ProjectionSyncDeps,
  queryKey: QueryKey,
): Promise<void> => {
  if (deps.statusStore.getState().status !== "ready") {
    deps.statusStore.getState().setReady();
  }
  await deps.queryClient.invalidateQueries({ queryKey });
};

// upsert fx multipliers and display currency when changed or forced
const syncFxRates = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
  force: boolean,
): Promise<boolean> => {
  const { displayCurrency, fxRates } = deps.settingsStore.getState();
  if (!force && !hasFxChanged(cache, displayCurrency, fxRates)) {
    return false;
  }

  const startedAt = nowMs();
  await deps.repository.upsertFxRates({ displayCurrency, fxRates });
  const durationMs = nowMs() - startedAt;

  cache.displayCurrency = displayCurrency;
  cache.fxRates = fxRates;
  deps.statusStore.getState().recordFxSync(durationMs);
  return true;
};

// run 120-month projection and write materialized tables to sqlite
const materializeDraft = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
  workingDraft: PortfolioSnapshot,
  simHash: string,
): Promise<boolean> => {
  const simStartedAt = nowMs();
  const projection = deps.runProjection({
    instruments: workingDraft.instruments,
    cashFlowRules: workingDraft.cashFlowRules,
    calculationAnchorDate: workingDraft.calculationAnchorDate,
    horizonMonths: READ_MODEL_HORIZON_MONTHS,
  });
  const simDurationMs = nowMs() - simStartedAt;
  if (deps.isStopped()) return false;

  const matStartedAt = nowMs();
  await deps.repository.materializeProjection({
    engineVersion: deps.engineVersion,
    simHash,
    instruments: workingDraft.instruments,
    projection,
  });
  const materializeDurationMs = nowMs() - matStartedAt;

  cache.simHash = simHash;
  deps.statusStore
    .getState()
    .recordSimRun(simDurationMs, materializeDurationMs);
  return true;
};

// reuse persisted tables on cold start when hash and engine version match
const tryReuseCachedReadModel = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
  simHash: string,
): Promise<boolean> => {
  const meta = await deps.repository.getMeta();
  if (deps.isStopped()) return false;
  if (!isCachedMetaValid(meta, simHash, deps.engineVersion)) return false;

  cache.simHash = simHash;
  cache.initialized = true;
  deps.statusStore.getState().recordCacheHit();
  await completeAndInvalidate(deps, rmKeys.all);
  return true;
};

// materialize draft, mark initialized, run optional post-materialize hook, and invalidate all queries
const materializeAndComplete = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
  workingDraft: PortfolioSnapshot,
  simHash: string,
  recordExtra?: () => void,
): Promise<void> => {
  const materialized = await materializeDraft(
    deps,
    cache,
    workingDraft,
    simHash,
  );
  if (!materialized || deps.isStopped()) return;

  cache.initialized = true;
  recordExtra?.();
  await completeAndInvalidate(deps, rmKeys.all);
};

// force-sync fx rates and materialize the latest working draft
const syncFxAndMaterializeLatest = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
  recordExtra?: () => void,
): Promise<void> => {
  await syncFxRates(deps, cache, true);
  if (deps.isStopped()) return;

  const { workingDraft } = deps.portfolioStore.getState();
  const simHash = computeSimulationHash(workingDraft);
  await materializeAndComplete(deps, cache, workingDraft, simHash, recordExtra);
};

// create encapsulated read-model synchronization service for init, recovery, and incremental updates
export const createProjectionSync = (
  deps: ProjectionSyncDeps,
): ProjectionSync => {
  const cache: MutableSyncCache = {
    initialized: false,
    simHash: null,
    displayCurrency: null,
    fxRates: null,
  };

  const runInit = async (): Promise<void> => {
    deps.statusStore.getState().setHydrating();
    const { needsRebuild } = await deps.repository.init();
    if (deps.isStopped()) return;

    await syncFxRates(deps, cache, true);
    if (deps.isStopped()) return;

    const { workingDraft } = deps.portfolioStore.getState();
    const simHash = computeSimulationHash(workingDraft);
    if (
      !needsRebuild &&
      (await tryReuseCachedReadModel(deps, cache, simHash))
    ) {
      return;
    }
    if (deps.isStopped()) return;

    await materializeAndComplete(deps, cache, workingDraft, simHash);
  };

  const runRecovery = async (): Promise<void> => {
    deps.statusStore.getState().setHydrating();
    await deps.repository.recreate();
    if (deps.isStopped()) return;

    await syncFxAndMaterializeLatest(deps, cache, () => {
      deps.statusStore.getState().recordRecovery();
    });
  };

  const runUpdate = async (
    syncFx: boolean,
    syncSim: boolean,
  ): Promise<void> => {
    const didSyncFx = syncFx ? await syncFxRates(deps, cache, false) : false;
    if (deps.isStopped()) return;

    let didMaterialize = false;
    if (syncSim) {
      const { workingDraft } = deps.portfolioStore.getState();
      const simHash = computeSimulationHash(workingDraft);
      if (simHash !== cache.simHash) {
        didMaterialize = await materializeDraft(
          deps,
          cache,
          workingDraft,
          simHash,
        );
        if (deps.isStopped()) return;
      }
    }

    if (!didMaterialize && !didSyncFx) return;
    await completeAndInvalidate(
      deps,
      didMaterialize ? rmKeys.all : rmKeys.fx.all,
    );
  };

  return {
    isInitialized: () => cache.initialized,
    runInit,
    runRecovery,
    runUpdate,
  };
};
