export type ReadModelStatus = "hydrating" | "ready" | "error";

export interface ReadModelMetrics {
  readonly lastSimDurationMs: number | null;
  readonly lastMaterializeDurationMs: number | null;
  readonly lastFxSyncDurationMs: number | null;
  readonly simRunCount: number;
  readonly fxSyncCount: number;
  readonly cacheHitCount: number;
  readonly recoveryCount: number;
}

export interface ReadModelStatusState {
  readonly status: ReadModelStatus;
  readonly error: Error | null;
  readonly metrics: ReadModelMetrics;
  readonly setHydrating: () => void;
  readonly setReady: () => void;
  readonly setError: (error: Error) => void;
  readonly recordFxSync: (durationMs: number) => void;
  readonly recordSimRun: (
    simDurationMs: number,
    materializeDurationMs: number,
  ) => void;
  readonly recordCacheHit: () => void;
  readonly recordRecovery: () => void;
  readonly reset: () => void;
}
