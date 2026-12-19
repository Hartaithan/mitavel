import {
  PROJECTION_ENGINE_VERSION,
  runNativePortfolioProjection,
} from "@/features/projection-engine/engine/portfolio-projection";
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
import type { ReadModelStatusState } from "@/features/read-model/models/status";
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
import type { StoreApi } from "zustand";

export { READ_MODEL_HORIZON_MONTHS };

interface MutableCoordinatorSubscriptions {
  subscribed: boolean;
  portfolio: (() => void) | null;
  settings: (() => void) | null;
}

// check simulation input references only, ignoring horizonMonths changes
const hasSimulationInputsChanged = (
  next: PortfolioSnapshot,
  prev: PortfolioSnapshot,
): boolean =>
  next.instruments !== prev.instruments ||
  next.cashFlowRules !== prev.cashFlowRules ||
  next.calculationAnchorDate !== prev.calculationAnchorDate;

// subscribe to write stores and enqueue simulation or fx-only passes on relevant mutations
const subscribeStores = (
  portfolioStore: StoreApi<PortfolioState>,
  settingsStore: StoreApi<SettingsState>,
  subscriptions: MutableCoordinatorSubscriptions,
  queue: PassQueue,
): void => {
  subscriptions.portfolio = portfolioStore.subscribe((nextState, prevState) => {
    if (queue.isStopped()) return;
    if (
      !hasSimulationInputsChanged(
        nextState.workingDraft,
        prevState.workingDraft,
      )
    ) {
      return;
    }
    void queue.enqueue("sim");
  });

  subscriptions.settings = settingsStore.subscribe((nextState, prevState) => {
    if (queue.isStopped()) return;
    if (
      nextState.displayCurrency === prevState.displayCurrency &&
      areFxRateTablesEqual(nextState.fxRates, prevState.fxRates)
    ) {
      return;
    }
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
      await sync.runUpdate(pass.syncFx, pass.syncSim);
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

  sync = createProjectionSync({
    repository: options.repository,
    queryClient: options.queryClient,
    portfolioStore,
    settingsStore,
    statusStore,
    runProjection,
    engineVersion,
    isStopped: () => queue.isStopped(),
  });

  const activeSync = sync;

  // subscribe once and run cold-start initialization if not yet initialized
  const start = async (): Promise<void> => {
    if (queue.isStopped()) return;
    if (!subscriptions.subscribed) {
      subscriptions.subscribed = true;
      subscribeStores(portfolioStore, settingsStore, subscriptions, queue);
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

  // trigger a single rebuild pass on query failure; transition to error on a second consecutive failure
  const recoverFromCorruption = async (): Promise<void> => {
    if (queue.isStopped()) return;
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

  // reset the consecutive-failure recovery guard after a successful read-model query
  const notifyQuerySuccess = (): void => {
    if (queue.isStopped()) return;
    recoveryGuard.resetOnSuccess();
  };

  return {
    start,
    stop,
    recoverFromCorruption,
    notifyQuerySuccess,
    waitForIdle: queue.waitForIdle,
  };
};
