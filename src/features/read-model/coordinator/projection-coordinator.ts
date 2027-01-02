import {
  PROJECTION_ENGINE_VERSION,
  runNativePortfolioProjection,
} from "@/features/projection-engine/engine/portfolio-projection";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import { isRecoverableSqliteError } from "@/features/read-model/coordinator/error-classification";
import { createPassQueue } from "@/features/read-model/coordinator/pass-queue";
import {
  createProjectionSync,
  READ_MODEL_HORIZON_MONTHS,
} from "@/features/read-model/coordinator/projection-sync";
import { createRecoveryGuard } from "@/features/read-model/coordinator/recovery-guard";
import type {
  CoordinatorPass,
  PassQueue,
  ProjectionCoordinator,
  ProjectionCoordinatorOptions,
  ProjectionSync,
  RecoveryGuard,
} from "@/features/read-model/models/coordinator";
import type {
  ReadModelScope,
  ReadModelStatusState,
} from "@/features/read-model/models/status";
import { useReadModelStatusStore } from "@/features/read-model/store/status-store";
import type {
  PortfolioSnapshot,
  PortfolioState,
} from "@/store/models/portfolio";
import type { SettingsState } from "@/store/models/settings";
import { usePortfolioStore } from "@/store/portfolio";
import { useSettingsStore } from "@/store/settings";
import { toError } from "@/utils/errors";
import { areFxRateTablesEqual } from "@/utils/fx-rates";
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import type { StoreApi } from "zustand";

export { READ_MODEL_HORIZON_MONTHS };

interface MutableCoordinatorSubscriptions {
  subscribed: boolean;
  portfolio: (() => void) | null;
  settings: (() => void) | null;
}

interface SubscribeStoresDeps {
  readonly portfolioStore: StoreApi<PortfolioState>;
  readonly settingsStore: StoreApi<SettingsState>;
  readonly statusStore: StoreApi<ReadModelStatusState>;
  readonly queryClient: QueryClient;
  readonly getDbGeneration: () => number;
  readonly subscriptions: MutableCoordinatorSubscriptions;
  readonly queue: PassQueue;
  readonly onPortfolioReset?: () => Promise<void> | void;
}

// check simulation input references only, ignoring horizonMonths and baseline metadata changes
const hasSimulationInputsChanged = (
  next: PortfolioSnapshot,
  prev: PortfolioSnapshot,
): boolean =>
  next.instruments !== prev.instruments ||
  next.cashFlowRules !== prev.cashFlowRules ||
  next.calculationAnchorDate !== prev.calculationAnchorDate;

// cancel in-flight reads and mark keys stale without refetching until sqlite COMMIT completes
const markPreCommitStale = (
  queryClient: QueryClient,
  queryKey: QueryKey,
): void => {
  void queryClient.cancelQueries({ queryKey });
  void queryClient.invalidateQueries({ queryKey, refetchType: "none" });
};

// detect reset to a clean empty portfolio so web cache snapshot can be evicted
const isCleanEmptyReset = (
  nextState: PortfolioState,
  prevState: PortfolioState,
): boolean => {
  if (nextState.isDirty) return false;
  if (nextState.workingDraft.instruments.length > 0) return false;
  if (nextState.workingDraft.cashFlowRules.length > 0) return false;
  if (prevState.isDirty) return true;
  if (prevState.workingDraft.instruments.length > 0) return true;
  return prevState.workingDraft.cashFlowRules.length > 0;
};

// subscribe to write stores and enqueue scoped passes with pre-COMMIT staleness transitions
const subscribeStores = ({
  portfolioStore,
  settingsStore,
  statusStore,
  queryClient,
  getDbGeneration,
  subscriptions,
  queue,
  onPortfolioReset,
}: SubscribeStoresDeps): void => {
  subscriptions.portfolio = portfolioStore.subscribe((nextState, prevState) => {
    if (queue.isStopped()) return;
    if (nextState.draftRevision === prevState.draftRevision) return;

    const generation = getDbGeneration();
    if (
      hasSimulationInputsChanged(nextState.workingDraft, prevState.workingDraft)
    ) {
      if (isCleanEmptyReset(nextState, prevState)) {
        void onPortfolioReset?.();
      }
      statusStore.getState().setScopeUpdating("draft");
      statusStore.getState().setScopeUpdating("forecast");
      markPreCommitStale(queryClient, rmKeys.all);
      void queue.enqueue("sim");
      return;
    }

    if (
      nextState.workingDraft.horizonMonths !==
      prevState.workingDraft.horizonMonths
    ) {
      statusStore.getState().setScopeUpdating("draft");
      markPreCommitStale(queryClient, rmKeys.draft.all);
      markPreCommitStale(
        queryClient,
        rmKeys.fx.forecastSeriesPrefix(generation),
      );
      markPreCommitStale(queryClient, rmKeys.fx.overviewPrefix(generation));
      void queue.enqueue("horizon");
      return;
    }

    statusStore.getState().setScopeUpdating("draft");
    markPreCommitStale(queryClient, rmKeys.draft.all);
    markPreCommitStale(
      queryClient,
      rmKeys.fx.portfolioInstrumentsPrefix(generation),
    );
    void queue.enqueue("draft");
  });

  subscriptions.settings = settingsStore.subscribe((nextState, prevState) => {
    if (queue.isStopped()) return;
    if (
      nextState.fxRevision === prevState.fxRevision &&
      nextState.displayCurrency === prevState.displayCurrency &&
      areFxRateTablesEqual(nextState.fxRates, prevState.fxRates)
    ) {
      return;
    }
    statusStore.getState().setScopeUpdating("fx");
    markPreCommitStale(queryClient, rmKeys.fx.all);
    void queue.enqueue("fx");
  });
};

// dispatch a dequeued pass to the sync service and finalize recovery guard state
const executePass = async (
  sync: ProjectionSync,
  recoveryGuard: RecoveryGuard,
  pass: CoordinatorPass,
): Promise<void> => {
  switch (pass.kind) {
    case "recover":
      try {
        await sync.runRecovery();
      } finally {
        recoveryGuard.finishAttempt();
      }
      return;
    case "init":
      await sync.runInit();
      return;
    case "update":
      await sync.runUpdate(pass);
  }
};

// create serialized latest-wins coordinator bridging write stores, projection engine, sqlite, and query cache
export const createProjectionCoordinator = (
  options: ProjectionCoordinatorOptions,
): ProjectionCoordinator => {
  const portfolioStore = options.portfolioStore ?? usePortfolioStore;
  const settingsStore = options.settingsStore ?? useSettingsStore;
  const statusStore: StoreApi<ReadModelStatusState> =
    options.statusStore ?? useReadModelStatusStore;
  const runProjection = options.runProjection ?? runNativePortfolioProjection;
  const engineVersion = options.engineVersion ?? PROJECTION_ENGINE_VERSION;
  const getDbGeneration = options.getDbGeneration ?? (() => 0);

  const recoveryGuard = createRecoveryGuard();
  const subscriptions: MutableCoordinatorSubscriptions = {
    subscribed: false,
    portfolio: null,
    settings: null,
  };

  let sync: ProjectionSync | null = null;
  const queue = createPassQueue({
    execute: async (pass) => {
      if (sync !== null) await executePass(sync, recoveryGuard, pass);
    },
    onError: (error) => {
      statusStore.getState().setError(toError(error));
    },
  });

  const onProjectionCommitted =
    options.onProjectionCommitted ??
    (() => options.repository.persistSnapshot?.());
  const onPortfolioReset =
    options.onPortfolioReset ??
    (() => options.repository.clearPersistedSnapshot?.());

  sync = createProjectionSync({
    repository: options.repository,
    queryClient: options.queryClient,
    portfolioStore,
    settingsStore,
    statusStore,
    runProjection,
    engineVersion,
    isStopped: () => queue.isStopped(),
    getDbGeneration,
    onBeforeRecreate: options.onBeforeRecreate,
    onProjectionCommitted,
  });

  const activeSync = sync;

  // subscribe once and run cold-start initialization if not yet initialized
  const start = async (): Promise<void> => {
    if (queue.isStopped()) return;
    if (!subscriptions.subscribed) {
      subscriptions.subscribed = true;
      subscribeStores({
        portfolioStore,
        settingsStore,
        statusStore,
        queryClient: options.queryClient,
        getDbGeneration,
        subscriptions,
        queue,
        onPortfolioReset,
      });
    }
    if (queue.isDraining()) {
      await queue.waitForIdle();
    }
    if (!queue.isStopped() && !activeSync.isInitialized()) {
      await queue.enqueue("init");
    }
  };

  // unsubscribe from stores and cancel queued passes
  const stop = (): void => {
    queue.cancel();
    subscriptions.portfolio?.();
    subscriptions.portfolio = null;
    subscriptions.settings?.();
    subscriptions.settings = null;
  };

  // trigger a single rebuild pass on recoverable query failure; ignore cancellations and parameter errors
  const recoverFromCorruption = async (error?: unknown): Promise<void> => {
    if (queue.isStopped()) return;
    if (!isRecoverableSqliteError(error)) return;
    if (recoveryGuard.isRecovering()) {
      await queue.waitForIdle();
      return;
    }
    if (!recoveryGuard.canAttempt()) {
      statusStore
        .getState()
        .setError(new Error("Read model recovery failed consecutively"));
      return;
    }
    recoveryGuard.beginAttempt();
    await queue.enqueue("recover");
  };

  // retry only the failed scope without re-issuing write commands
  const retryScope = async (scope: ReadModelScope): Promise<void> => {
    if (queue.isStopped()) return;
    if (!activeSync.isInitialized()) {
      await queue.enqueue("init");
      return;
    }
    statusStore.getState().setScopeHydrating(scope);
    switch (scope) {
      case "fx":
        await queue.enqueue("fx");
        return;
      case "draft":
        await queue.enqueue("draft");
        return;
      case "forecast":
        await queue.enqueue("sim");
    }
  };

  // reset the consecutive-failure recovery guard after a successful read-model query
  const notifyQuerySuccess = (): void => {
    if (queue.isStopped()) return;
    recoveryGuard.resetOnSuccess();
  };

  return {
    start,
    stop,
    recoverFromCorruption,
    retryScope,
    notifyQuerySuccess,
    waitForIdle: queue.waitForIdle,
  };
};
