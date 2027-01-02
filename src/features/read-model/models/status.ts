export type ReadModelStatus = "hydrating" | "ready" | "error";

export type ReadModelScope = "draft" | "fx" | "forecast";

export type ReadModelGateKind = "hydrating" | "ready" | "updating" | "error";

export interface HydratingReadModelGate {
  readonly kind: "hydrating";
  readonly error: null;
}

export interface ReadyReadModelGate {
  readonly kind: "ready";
  readonly error: null;
}

export interface UpdatingReadModelGate {
  readonly kind: "updating";
  readonly error: null;
}

export interface ErrorReadModelGate {
  readonly kind: "error";
  readonly error: Error;
}

export type ReadModelGate =
  | HydratingReadModelGate
  | ReadyReadModelGate
  | UpdatingReadModelGate
  | ErrorReadModelGate;

export interface ReadModelGates {
  readonly draft: ReadModelGate;
  readonly fx: ReadModelGate;
  readonly forecast: ReadModelGate;
}

export interface ReadModelMetrics {
  readonly lastSimDurationMs: number | null;
  readonly lastMaterializeDurationMs: number | null;
  readonly lastFxSyncDurationMs: number | null;
  readonly simRunCount: number;
  readonly fxSyncCount: number;
  readonly draftPublishCount: number;
  readonly cacheHitCount: number;
  readonly recoveryCount: number;
}

export interface ReadModelStatusState {
  readonly status: ReadModelStatus;
  readonly error: Error | null;
  readonly gates: ReadModelGates;
  readonly metrics: ReadModelMetrics;
  readonly setHydrating: () => void;
  readonly setReady: () => void;
  readonly setError: (error: Error) => void;
  readonly setScopeHydrating: (scope: ReadModelScope) => void;
  readonly setScopeReady: (scope: ReadModelScope) => void;
  readonly setScopeUpdating: (scope: ReadModelScope) => void;
  readonly setScopeError: (scope: ReadModelScope, error: Error) => void;
  readonly recordFxSync: (durationMs: number) => void;
  readonly recordDraftPublish: () => void;
  readonly recordSimRun: (
    simDurationMs: number,
    materializeDurationMs: number,
  ) => void;
  readonly recordCacheHit: () => void;
  readonly recordRecovery: () => void;
  readonly reset: () => void;
}
