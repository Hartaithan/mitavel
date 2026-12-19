import type { RecoveryGuard } from "@/features/read-model/models/coordinator";

interface MutableRecoveryGuardState {
  active: boolean;
  attemptedSinceSuccess: boolean;
}

// track the 1-shot corruption recovery policy across consecutive query failures
export const createRecoveryGuard = (): RecoveryGuard => {
  const state: MutableRecoveryGuardState = {
    active: false,
    attemptedSinceSuccess: false,
  };

  return {
    isRecovering: () => state.active,
    canAttempt: () => !state.active && !state.attemptedSinceSuccess,
    beginAttempt: () => {
      state.active = true;
      state.attemptedSinceSuccess = true;
    },
    finishAttempt: () => {
      state.active = false;
    },
    resetOnSuccess: () => {
      if (!state.active) state.attemptedSinceSuccess = false;
    },
  };
};
