import type {
  ReadModelMetrics,
  ReadModelStatusState,
} from "@/features/read-model/models/status";
import { create, type StoreApi, type UseBoundStore } from "zustand";

const INITIAL_METRICS: ReadModelMetrics = {
  lastSimDurationMs: null,
  lastMaterializeDurationMs: null,
  lastFxSyncDurationMs: null,
  simRunCount: 0,
  fxSyncCount: 0,
  cacheHitCount: 0,
  recoveryCount: 0,
};

export const createReadModelStatusStore = (): UseBoundStore<
  StoreApi<ReadModelStatusState>
> =>
  create<ReadModelStatusState>()((set) => ({
    status: "hydrating",
    error: null,
    metrics: INITIAL_METRICS,
    setHydrating: () => set({ status: "hydrating", error: null }),
    setReady: () => set({ status: "ready", error: null }),
    setError: (error) => set({ status: "error", error }),
    recordFxSync: (durationMs) =>
      set((state) => ({
        metrics: {
          ...state.metrics,
          lastFxSyncDurationMs: durationMs,
          fxSyncCount: state.metrics.fxSyncCount + 1,
        },
      })),
    recordSimRun: (simDurationMs, materializeDurationMs) =>
      set((state) => ({
        metrics: {
          ...state.metrics,
          lastSimDurationMs: simDurationMs,
          lastMaterializeDurationMs: materializeDurationMs,
          simRunCount: state.metrics.simRunCount + 1,
        },
      })),
    recordCacheHit: () =>
      set((state) => ({
        metrics: {
          ...state.metrics,
          cacheHitCount: state.metrics.cacheHitCount + 1,
        },
      })),
    recordRecovery: () =>
      set((state) => ({
        metrics: {
          ...state.metrics,
          recoveryCount: state.metrics.recoveryCount + 1,
        },
      })),
    reset: () =>
      set({ status: "hydrating", error: null, metrics: INITIAL_METRICS }),
  }));

export const useReadModelStatusStore = createReadModelStatusStore();
