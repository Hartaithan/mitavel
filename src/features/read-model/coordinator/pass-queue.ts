import type {
  CoordinatorPass,
  PassQueue,
  PassRequestKind,
} from "@/features/read-model/models/coordinator";

interface MutablePendingPasses {
  recover: boolean;
  init: boolean;
  fx: boolean;
  draft: boolean;
  horizon: boolean;
  sim: boolean;
}

interface MutablePassQueueState {
  stopped: boolean;
  activeDrainPromise: Promise<void> | null;
  readonly pending: MutablePendingPasses;
}

const hasPending = (pending: MutablePendingPasses): boolean =>
  pending.recover ||
  pending.init ||
  pending.fx ||
  pending.draft ||
  pending.horizon ||
  pending.sim;

const clearPending = (pending: MutablePendingPasses): void => {
  pending.recover = false;
  pending.init = false;
  pending.fx = false;
  pending.draft = false;
  pending.horizon = false;
  pending.sim = false;
};

const setPending = (
  pending: MutablePendingPasses,
  kind: PassRequestKind,
): void => {
  pending[kind] = true;
};

// dequeue the highest-priority pending pass and coalesce subsumed flags
const takeNextPass = (
  pending: MutablePendingPasses,
): CoordinatorPass | null => {
  if (pending.recover) {
    clearPending(pending);
    return { kind: "recover" };
  }
  if (pending.init) {
    pending.init = false;
    pending.fx = false;
    pending.draft = false;
    pending.horizon = false;
    pending.sim = false;
    return { kind: "init" };
  }
  if (pending.fx || pending.draft || pending.horizon || pending.sim) {
    const pass: CoordinatorPass = {
      kind: "update",
      syncFx: pending.fx,
      syncDraft: pending.draft || pending.horizon || pending.sim,
      syncHorizon: pending.horizon,
      syncSim: pending.sim,
    };
    pending.fx = false;
    pending.draft = false;
    pending.horizon = false;
    pending.sim = false;
    return pass;
  }
  return null;
};

interface PassQueueOptions {
  readonly execute: (pass: CoordinatorPass) => Promise<void>;
  readonly onError: (error: unknown) => void;
}

// create a serialized latest-wins queue with priority order recover > init > update
export const createPassQueue = (options: PassQueueOptions): PassQueue => {
  const state: MutablePassQueueState = {
    stopped: false,
    activeDrainPromise: null,
    pending: {
      recover: false,
      init: false,
      fx: false,
      draft: false,
      horizon: false,
      sim: false,
    },
  };

  const runDrain = async (): Promise<void> => {
    try {
      while (!state.stopped) {
        const pass = takeNextPass(state.pending);
        if (pass === null) break;
        await options.execute(pass);
      }
    } catch (error) {
      clearPending(state.pending);
      if (!state.stopped) options.onError(error);
    }
  };

  // start or reuse the single active drain loop and re-trigger if new work arrived mid-settlement
  const scheduleDrain = (): Promise<void> => {
    if (state.stopped || !hasPending(state.pending)) {
      return Promise.resolve();
    }
    if (state.activeDrainPromise !== null) {
      return state.activeDrainPromise;
    }
    const drainPromise = runDrain().finally(() => {
      if (state.activeDrainPromise === drainPromise) {
        state.activeDrainPromise = null;
      }
      if (!state.stopped && hasPending(state.pending)) {
        void scheduleDrain();
      }
    });
    state.activeDrainPromise = drainPromise;
    return drainPromise;
  };

  const waitForIdle = async (): Promise<void> => {
    while (state.activeDrainPromise !== null) {
      await state.activeDrainPromise;
    }
  };

  const enqueue = async (kind: PassRequestKind): Promise<void> => {
    if (state.stopped) return;
    setPending(state.pending, kind);
    await scheduleDrain();
    await waitForIdle();
  };

  const cancel = (): void => {
    state.stopped = true;
    clearPending(state.pending);
  };

  return {
    enqueue,
    cancel,
    waitForIdle,
    isDraining: () => state.activeDrainPromise !== null,
    isStopped: () => state.stopped,
  };
};
