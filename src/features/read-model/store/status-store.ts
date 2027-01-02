import type {
  ReadModelGate,
  ReadModelGates,
  ReadModelMetrics,
  ReadModelScope,
  ReadModelStatus,
  ReadModelStatusState,
} from "@/features/read-model/models/status";
import { create, type StoreApi, type UseBoundStore } from "zustand";

const HYDRATING_GATE: ReadModelGate = { kind: "hydrating", error: null };
const READY_GATE: ReadModelGate = { kind: "ready", error: null };
const UPDATING_GATE: ReadModelGate = { kind: "updating", error: null };

const INITIAL_GATES: ReadModelGates = {
  draft: HYDRATING_GATE,
  fx: HYDRATING_GATE,
  forecast: HYDRATING_GATE,
};

const ALL_READY_GATES: ReadModelGates = {
  draft: READY_GATE,
  fx: READY_GATE,
  forecast: READY_GATE,
};

const INITIAL_METRICS: ReadModelMetrics = {
  lastSimDurationMs: null,
  lastMaterializeDurationMs: null,
  lastFxSyncDurationMs: null,
  simRunCount: 0,
  fxSyncCount: 0,
  draftPublishCount: 0,
  cacheHitCount: 0,
  recoveryCount: 0,
};

const deriveLegacyStatus = (gates: ReadModelGates): ReadModelStatus => {
  if (
    gates.draft.kind === "error" ||
    gates.fx.kind === "error" ||
    gates.forecast.kind === "error"
  ) {
    return "error";
  }
  if (
    gates.draft.kind === "hydrating" ||
    gates.fx.kind === "hydrating" ||
    gates.forecast.kind === "hydrating"
  ) {
    return "hydrating";
  }
  return "ready";
};

const deriveLegacyError = (gates: ReadModelGates): Error | null => {
  if (gates.draft.kind === "error") return gates.draft.error;
  if (gates.fx.kind === "error") return gates.fx.error;
  if (gates.forecast.kind === "error") return gates.forecast.error;
  return null;
};

const applyGateUpdate = (
  gates: ReadModelGates,
  scope: ReadModelScope,
  nextGate: ReadModelGate,
): Pick<ReadModelStatusState, "gates" | "status" | "error"> => {
  const nextGates: ReadModelGates = {
    ...gates,
    [scope]: nextGate,
  };
  return {
    gates: nextGates,
    status: deriveLegacyStatus(nextGates),
    error: deriveLegacyError(nextGates),
  };
};

export const createReadModelStatusStore = (): UseBoundStore<
  StoreApi<ReadModelStatusState>
> =>
  create<ReadModelStatusState>()((set) => ({
    status: "hydrating",
    error: null,
    gates: INITIAL_GATES,
    metrics: INITIAL_METRICS,
    setHydrating: () =>
      set({ status: "hydrating", error: null, gates: INITIAL_GATES }),
    setReady: () =>
      set({ status: "ready", error: null, gates: ALL_READY_GATES }),
    setError: (error) => {
      const errorGate: ReadModelGate = { kind: "error", error };
      set({
        status: "error",
        error,
        gates: {
          draft: errorGate,
          fx: errorGate,
          forecast: errorGate,
        },
      });
    },
    setScopeHydrating: (scope) =>
      set((state) => applyGateUpdate(state.gates, scope, HYDRATING_GATE)),
    setScopeReady: (scope) =>
      set((state) => applyGateUpdate(state.gates, scope, READY_GATE)),
    setScopeUpdating: (scope) =>
      set((state) =>
        state.gates[scope].kind === "ready"
          ? applyGateUpdate(state.gates, scope, UPDATING_GATE)
          : state,
      ),
    setScopeError: (scope, error) =>
      set((state) =>
        applyGateUpdate(state.gates, scope, { kind: "error", error }),
      ),
    recordFxSync: (durationMs) =>
      set((state) => ({
        metrics: {
          ...state.metrics,
          lastFxSyncDurationMs: durationMs,
          fxSyncCount: state.metrics.fxSyncCount + 1,
        },
      })),
    recordDraftPublish: () =>
      set((state) => ({
        metrics: {
          ...state.metrics,
          draftPublishCount: state.metrics.draftPublishCount + 1,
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
      set({
        status: "hydrating",
        error: null,
        gates: INITIAL_GATES,
        metrics: INITIAL_METRICS,
      }),
  }));

export const useReadModelStatusStore = createReadModelStatusStore();
