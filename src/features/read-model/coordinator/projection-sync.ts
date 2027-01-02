import type {
  ReadModelMeta,
  ReadModelRepository,
} from "@/database/models/repository";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import type {
  ProjectionSync,
  RunProjectionFn,
  UpdatePass,
} from "@/features/read-model/models/coordinator";
import type { ReadModelStatusState } from "@/features/read-model/models/status";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import type {
  PortfolioSnapshot,
  PortfolioState,
} from "@/store/models/portfolio";
import type { SettingsState } from "@/store/models/settings";
import { computeSimulationHash } from "@/store/utils/snapshot-hash";
import { toError } from "@/utils/errors";
import { areFxRateTablesEqual } from "@/utils/fx-rates";
import type { QueryClient } from "@tanstack/react-query";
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
  readonly getDbGeneration: () => number;
  readonly onBeforeRecreate?: () => Promise<void> | void;
  readonly onProjectionCommitted?: () => Promise<void> | void;
}

interface SyncForecastStageOptions {
  readonly allowCacheHit: boolean;
  readonly recordRecovery?: boolean;
}

interface DraftUpdateResult {
  readonly succeeded: boolean;
  readonly workingDraft: PortfolioSnapshot | null;
  readonly simHash: string | null;
}

interface CachedSimInputs {
  readonly instruments: readonly ProjectionInstrument[];
  readonly cashFlowRules: readonly CashFlowRule[];
  readonly calculationAnchorDate: CalendarDate;
  readonly simHash: string;
}

interface MutableSyncCache {
  initialized: boolean;
  simHash: string | null;
  lastSimInputs: CachedSimInputs | null;
  publishedDraftRevision: number | null;
  publishedDraftSimHash: string | null;
  fxRevision: number | null;
  displayCurrency: CurrencyCode | null;
  fxRates: FxRateTable | null;
}

const nowMs = (): number =>
  typeof performance !== "undefined" ? performance.now() : Date.now();

// reuse computed simulation hash when simulation input references are unchanged
const resolveSimHash = (
  cache: MutableSyncCache,
  workingDraft: PortfolioSnapshot,
): string => {
  const prev = cache.lastSimInputs;
  if (
    prev !== null &&
    prev.instruments === workingDraft.instruments &&
    prev.cashFlowRules === workingDraft.cashFlowRules &&
    prev.calculationAnchorDate === workingDraft.calculationAnchorDate
  ) {
    return prev.simHash;
  }
  const simHash = computeSimulationHash(workingDraft);
  cache.lastSimInputs = {
    instruments: workingDraft.instruments,
    cashFlowRules: workingDraft.cashFlowRules,
    calculationAnchorDate: workingDraft.calculationAnchorDate,
    simHash,
  };
  return simHash;
};

// compare stored fx snapshot against current settings
const hasFxChanged = (
  cache: MutableSyncCache,
  fxRevision: number,
  displayCurrency: CurrencyCode,
  fxRates: FxRateTable,
): boolean => {
  if (cache.fxRevision !== fxRevision) return true;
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

// upsert fx multipliers, source rates, and display currency when changed or forced
const syncFxRates = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
  force: boolean,
): Promise<boolean> => {
  const { fxRevision, displayCurrency, fxRates } =
    deps.settingsStore.getState();
  if (!force && !hasFxChanged(cache, fxRevision, displayCurrency, fxRates)) {
    return false;
  }

  const startedAt = nowMs();
  await deps.repository.upsertFxRates({ fxRevision, displayCurrency, fxRates });
  const durationMs = nowMs() - startedAt;

  cache.fxRevision = fxRevision;
  cache.displayCurrency = displayCurrency;
  cache.fxRates = fxRates;
  deps.statusStore.getState().recordFxSync(durationMs);
  return true;
};

// publish draft metadata, instruments, and cash-flow rules into sqlite
const publishDraftState = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
  state: PortfolioState,
  simHash: string,
  fullRewrite: boolean,
): Promise<void> => {
  const { workingDraft } = state;
  if (fullRewrite) {
    await deps.repository.publishDraft({
      draftRevision: state.draftRevision,
      simHash,
      anchorDate: workingDraft.calculationAnchorDate,
      horizonMonths: workingDraft.horizonMonths,
      isDirty: state.isDirty,
      instruments: workingDraft.instruments,
      cashFlowRules: workingDraft.cashFlowRules,
      instrumentDraftStatusById: state.draftStatusById,
      cashFlowDraftStatusById: state.cashFlowDraftStatusById,
    });
  } else {
    const instrumentDraftStatusById = state.isDirty
      ? state.draftStatusById
      : undefined;
    const cashFlowDraftStatusById = state.isDirty
      ? state.cashFlowDraftStatusById
      : undefined;
    await deps.repository.updateDraftMetaAndStatuses({
      draftRevision: state.draftRevision,
      simHash,
      anchorDate: workingDraft.calculationAnchorDate,
      horizonMonths: workingDraft.horizonMonths,
      isDirty: state.isDirty,
      resetAllStatusesToUnchanged: !state.isDirty,
      instrumentDraftStatusById,
      cashFlowDraftStatusById,
    });
  }
  cache.publishedDraftRevision = state.draftRevision;
  cache.publishedDraftSimHash = simHash;
  deps.statusStore.getState().recordDraftPublish();
};

// run 120-month projection outside sqlite transactions and write materialized tables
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

// sync forecast stage independently so forecast failures do not block draft or fx scopes
const syncForecastStage = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
  workingDraft: PortfolioSnapshot,
  simHash: string,
  options: SyncForecastStageOptions,
): Promise<boolean> => {
  try {
    if (options.allowCacheHit) {
      const meta = await deps.repository.getMeta();
      if (deps.isStopped()) return false;
      if (isCachedMetaValid(meta, simHash, deps.engineVersion)) {
        cache.simHash = simHash;
        cache.initialized = true;
        deps.statusStore.getState().recordCacheHit();
        deps.statusStore.getState().setScopeReady("forecast");
        await deps.queryClient.invalidateQueries({ queryKey: rmKeys.all });
        return true;
      }
    }

    const materialized = await materializeDraft(
      deps,
      cache,
      workingDraft,
      simHash,
    );
    if (!materialized || deps.isStopped()) return false;

    cache.initialized = true;
    if (options.recordRecovery) {
      deps.statusStore.getState().recordRecovery();
    }
    deps.statusStore.getState().setScopeReady("forecast");
    await deps.onProjectionCommitted?.();
    await deps.queryClient.invalidateQueries({ queryKey: rmKeys.all });
    return true;
  } catch (error) {
    cache.initialized = true;
    if (!deps.isStopped()) {
      deps.statusStore.getState().setScopeError("forecast", toError(error));
    }
    return false;
  }
};

const syncFxOnUpdate = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
): Promise<void> => {
  try {
    const fxGate = deps.statusStore.getState().gates.fx.kind;
    const forceFx = fxGate !== "ready" && fxGate !== "updating";
    const didSyncFx = await syncFxRates(deps, cache, forceFx);
    if (deps.isStopped()) return;
    deps.statusStore.getState().setScopeReady("fx");
    if (didSyncFx || forceFx) {
      await deps.queryClient.invalidateQueries({ queryKey: rmKeys.fx.all });
    }
  } catch (error) {
    if (!deps.isStopped()) {
      deps.statusStore.getState().setScopeError("fx", toError(error));
    }
  }
};

const syncDraftOnUpdate = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
  pass: UpdatePass,
  generation: number,
): Promise<DraftUpdateResult> => {
  try {
    const portfolioState = deps.portfolioStore.getState();
    const workingDraft = portfolioState.workingDraft;
    const simHash = resolveSimHash(cache, workingDraft);
    const fullRewrite =
      cache.publishedDraftSimHash !== simHash ||
      cache.publishedDraftRevision === null;
    await publishDraftState(deps, cache, portfolioState, simHash, fullRewrite);
    if (deps.isStopped()) {
      return { succeeded: false, workingDraft, simHash };
    }
    deps.statusStore.getState().setScopeReady("draft");
    await deps.queryClient.invalidateQueries({ queryKey: rmKeys.draft.all });

    if (!pass.syncSim) {
      if (pass.syncHorizon) {
        await deps.queryClient.invalidateQueries({
          queryKey: rmKeys.fx.forecastSeriesPrefix(generation),
        });
        await deps.queryClient.invalidateQueries({
          queryKey: rmKeys.fx.overviewPrefix(generation),
        });
      } else {
        // baseline save / status update refreshes instrument badges without refetching summary or overview
        await deps.queryClient.invalidateQueries({
          queryKey: rmKeys.fx.portfolioInstrumentsPrefix(generation),
        });
      }
    }
    return { succeeded: true, workingDraft, simHash };
  } catch (error) {
    if (!deps.isStopped()) {
      deps.statusStore.getState().setScopeError("draft", toError(error));
    }
    return { succeeded: false, workingDraft: null, simHash: null };
  }
};

const syncForecastOnUpdate = async (
  deps: ProjectionSyncDeps,
  cache: MutableSyncCache,
  draftResult: DraftUpdateResult,
): Promise<void> => {
  const workingDraft =
    draftResult.workingDraft ?? deps.portfolioStore.getState().workingDraft;
  const simHash = draftResult.simHash ?? resolveSimHash(cache, workingDraft);
  const forecastGate = deps.statusStore.getState().gates.forecast.kind;
  const needsMaterialize =
    simHash !== cache.simHash ||
    forecastGate === "error" ||
    forecastGate === "hydrating";

  if (!needsMaterialize) {
    deps.statusStore.getState().setScopeReady("forecast");
    return;
  }

  try {
    const materialized = await materializeDraft(
      deps,
      cache,
      workingDraft,
      simHash,
    );
    if (!materialized || deps.isStopped()) return;
    deps.statusStore.getState().setScopeReady("forecast");
    await deps.onProjectionCommitted?.();
    await deps.queryClient.invalidateQueries({ queryKey: rmKeys.sim.all });
    await deps.queryClient.invalidateQueries({ queryKey: rmKeys.fx.all });
  } catch (error) {
    if (!deps.isStopped()) {
      deps.statusStore.getState().setScopeError("forecast", toError(error));
    }
  }
};

// create encapsulated read-model synchronization service for init, recovery, and scoped updates
export const createProjectionSync = (
  deps: ProjectionSyncDeps,
): ProjectionSync => {
  const cache: MutableSyncCache = {
    initialized: false,
    simHash: null,
    lastSimInputs: null,
    publishedDraftRevision: null,
    publishedDraftSimHash: null,
    fxRevision: null,
    displayCurrency: null,
    fxRates: null,
  };

  const runInit = async (): Promise<void> => {
    deps.statusStore.getState().setHydrating();
    const { needsRebuild } = await deps.repository.init();
    if (deps.isStopped()) return;

    // stage 1a: fx rates (satisfies fk constraints before draft writes)
    await syncFxRates(deps, cache, true);
    if (deps.isStopped()) return;
    deps.statusStore.getState().setScopeReady("fx");

    // stage 1b: reconcile draft tables and open draft reads immediately
    const portfolioState = deps.portfolioStore.getState();
    const simHash = resolveSimHash(cache, portfolioState.workingDraft);
    const existingDraftMeta = needsRebuild
      ? null
      : await deps.repository.getDraftMeta();
    if (deps.isStopped()) return;

    const needsFullDraftWrite =
      existingDraftMeta === null ||
      existingDraftMeta.simHash !== simHash ||
      existingDraftMeta.anchorDate !==
        portfolioState.workingDraft.calculationAnchorDate;

    await publishDraftState(
      deps,
      cache,
      portfolioState,
      simHash,
      needsFullDraftWrite,
    );
    if (deps.isStopped()) return;
    deps.statusStore.getState().setScopeReady("draft");
    await deps.queryClient.invalidateQueries({ queryKey: rmKeys.draft.all });

    // stage 2: forecast reuse or materialization
    await syncForecastStage(deps, cache, portfolioState.workingDraft, simHash, {
      allowCacheHit: !needsRebuild,
    });
  };

  const runRecovery = async (): Promise<void> => {
    deps.statusStore.getState().setHydrating();
    await deps.onBeforeRecreate?.();
    await deps.repository.recreate();
    if (deps.isStopped()) return;

    cache.simHash = null;
    cache.publishedDraftRevision = null;
    cache.publishedDraftSimHash = null;
    cache.fxRevision = null;

    await syncFxRates(deps, cache, true);
    if (deps.isStopped()) return;
    deps.statusStore.getState().setScopeReady("fx");

    const portfolioState = deps.portfolioStore.getState();
    const simHash = resolveSimHash(cache, portfolioState.workingDraft);
    await publishDraftState(deps, cache, portfolioState, simHash, true);
    if (deps.isStopped()) return;
    deps.statusStore.getState().setScopeReady("draft");

    await syncForecastStage(deps, cache, portfolioState.workingDraft, simHash, {
      allowCacheHit: false,
      recordRecovery: true,
    });
  };

  const runUpdate = async (pass: UpdatePass): Promise<void> => {
    const generation = deps.getDbGeneration();

    if (pass.syncFx) {
      await syncFxOnUpdate(deps, cache);
      if (deps.isStopped()) return;
    }

    let draftResult: DraftUpdateResult = {
      succeeded: true,
      workingDraft: null,
      simHash: null,
    };
    if (pass.syncDraft) {
      draftResult = await syncDraftOnUpdate(deps, cache, pass, generation);
      if (!draftResult.succeeded || deps.isStopped()) return;
    }

    if (pass.syncSim) {
      await syncForecastOnUpdate(deps, cache, draftResult);
    }
  };

  return {
    isInitialized: () => cache.initialized,
    runInit,
    runRecovery,
    runUpdate,
  };
};
