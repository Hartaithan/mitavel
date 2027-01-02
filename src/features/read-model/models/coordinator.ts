import type { ReadModelRepository } from "@/database/models/repository";
import type {
  NativePortfolioProjectionInput,
  NativePortfolioProjectionResult,
} from "@/features/projection-engine/models/portfolio-projection";
import type {
  ReadModelScope,
  ReadModelStatusState,
} from "@/features/read-model/models/status";
import type { PortfolioState } from "@/store/models/portfolio";
import type { SettingsState } from "@/store/models/settings";
import type { QueryClient } from "@tanstack/react-query";
import type { StoreApi } from "zustand";

export type RunProjectionFn = (
  input: NativePortfolioProjectionInput,
) => NativePortfolioProjectionResult;

export interface ProjectionCoordinatorOptions {
  readonly repository: ReadModelRepository;
  readonly queryClient: QueryClient;
  readonly portfolioStore?: StoreApi<PortfolioState>;
  readonly settingsStore?: StoreApi<SettingsState>;
  readonly statusStore?: StoreApi<ReadModelStatusState>;
  readonly runProjection?: RunProjectionFn;
  readonly engineVersion?: number;
  readonly getDbGeneration?: () => number;
  readonly onBeforeRecreate?: () => Promise<void> | void;
  readonly onProjectionCommitted?: () => Promise<void> | void;
  readonly onPortfolioReset?: () => Promise<void> | void;
}

export interface ProjectionCoordinator {
  readonly start: () => Promise<void>;
  readonly stop: () => void;
  readonly recoverFromCorruption: (error?: unknown) => Promise<void>;
  readonly retryScope: (scope: ReadModelScope) => Promise<void>;
  readonly notifyQuerySuccess: () => void;
  readonly waitForIdle: () => Promise<void>;
}

export interface ReadModelContextValue {
  readonly repository: ReadModelRepository | null;
  readonly coordinator: ProjectionCoordinator | null;
  readonly generation: number;
  readonly retryScope: (scope: ReadModelScope) => Promise<void>;
}

interface RecoverPass {
  readonly kind: "recover";
}

interface InitPass {
  readonly kind: "init";
}

export interface UpdatePass {
  readonly kind: "update";
  readonly syncFx: boolean;
  readonly syncDraft: boolean;
  readonly syncHorizon: boolean;
  readonly syncSim: boolean;
}

export type CoordinatorPass = RecoverPass | InitPass | UpdatePass;

export type PassRequestKind =
  "recover" | "init" | "fx" | "draft" | "horizon" | "sim";

export interface PassQueue {
  readonly enqueue: (kind: PassRequestKind) => Promise<void>;
  readonly cancel: () => void;
  readonly waitForIdle: () => Promise<void>;
  readonly isDraining: () => boolean;
  readonly isStopped: () => boolean;
}

export interface RecoveryGuard {
  readonly isRecovering: () => boolean;
  readonly canAttempt: () => boolean;
  readonly beginAttempt: () => void;
  readonly finishAttempt: () => void;
  readonly resetOnSuccess: () => void;
}

export interface ProjectionSync {
  readonly isInitialized: () => boolean;
  readonly runInit: () => Promise<void>;
  readonly runRecovery: () => Promise<void>;
  readonly runUpdate: (pass: UpdatePass) => Promise<void>;
}
