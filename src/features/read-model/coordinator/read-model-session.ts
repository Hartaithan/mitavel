import type { ReadModelRepository } from "@/database/models/repository";
import { openReadModelRepository } from "@/database/repository";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import { createProjectionCoordinator } from "@/features/read-model/coordinator/projection-coordinator";
import {
  getQueryClient,
  registerReadModelQueryCallbacks,
} from "@/features/read-model/coordinator/query-client";
import type {
  ProjectionCoordinator,
  ReadModelContextValue,
} from "@/features/read-model/models/coordinator";
import type { ReadModelScope } from "@/features/read-model/models/status";
import { useReadModelStatusStore } from "@/features/read-model/store/status-store";
import { toError } from "@/utils/errors";
import type { QueryClient } from "@tanstack/react-query";

const CLOSE_WAIT_TIMEOUT_MS = 2_000;

interface MutableSessionState {
  cancelled: boolean;
  generation: number;
  repository: ReadModelRepository | null;
  coordinator: ProjectionCoordinator | null;
  unregisterCallbacks: (() => void) | null;
}

interface ReadModelSessionHandle {
  readonly start: () => void;
  readonly dispose: () => void;
}

// await coordinator idle up to the timeout before closing sqlite
const waitForCoordinatorWithTimeout = async (
  coordinator: ProjectionCoordinator,
): Promise<void> => {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<void>((resolve) => {
    timeoutId = setTimeout(resolve, CLOSE_WAIT_TIMEOUT_MS);
  });
  try {
    await Promise.race([coordinator.waitForIdle(), timeoutPromise]);
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId);
  }
};

// stop coordinator, wait for in-flight writes, and close the repository handle
const closeSessionResources = async (
  coordinator: ProjectionCoordinator | null,
  repository: ReadModelRepository | null,
): Promise<void> => {
  if (coordinator !== null) {
    coordinator.stop();
    if (repository !== null) {
      await waitForCoordinatorWithTimeout(coordinator);
    }
  }
  if (repository === null) return;
  await repository.close();
};

const rotateGenerationAndClearCache = async (
  queryClient: QueryClient,
  state: MutableSessionState,
): Promise<number> => {
  await queryClient.cancelQueries({ queryKey: rmKeys.all });
  queryClient.removeQueries({ queryKey: rmKeys.all });
  state.generation += 1;
  return state.generation;
};

const bindCallbacksForGeneration = (
  state: MutableSessionState,
  coordinator: ProjectionCoordinator,
  generation: number,
): void => {
  state.unregisterCallbacks?.();
  state.unregisterCallbacks = registerReadModelQueryCallbacks({
    generation,
    onError: (error) => {
      void coordinator.recoverFromCorruption(error);
    },
    onSuccess: () => coordinator.notifyQuerySuccess(),
  });
};

// manage repository open, generation rotation, scoped retry, and teardown outside React effects
export const createReadModelSession = (
  onContextChange: (value: ReadModelContextValue) => void,
): ReadModelSessionHandle => {
  const queryClient = getQueryClient();
  const state: MutableSessionState = {
    cancelled: false,
    generation: 0,
    repository: null,
    coordinator: null,
    unregisterCallbacks: null,
  };

  const publishContext = (): void => {
    onContextChange({
      repository: state.repository,
      coordinator: state.coordinator,
      generation: state.generation,
      retryScope,
    });
  };

  const retryScope = async (scope: ReadModelScope): Promise<void> => {
    if (state.cancelled) return;
    if (state.coordinator !== null) {
      await state.coordinator.retryScope(scope);
      return;
    }
    await openAndStart();
  };

  const handleBeforeRecreate = async (): Promise<void> => {
    const rotatedGen = await rotateGenerationAndClearCache(queryClient, state);
    if (state.cancelled || state.coordinator === null) return;
    bindCallbacksForGeneration(state, state.coordinator, rotatedGen);
    publishContext();
  };

  const openAndStart = async (): Promise<void> => {
    try {
      useReadModelStatusStore.getState().setHydrating();
      const repository = await openReadModelRepository();
      if (state.cancelled) {
        void repository.close();
        return;
      }
      state.repository = repository;

      const generation = await rotateGenerationAndClearCache(
        queryClient,
        state,
      );
      if (state.cancelled) {
        void repository.close();
        return;
      }

      const coordinator = createProjectionCoordinator({
        repository,
        queryClient,
        getDbGeneration: () => state.generation,
        onBeforeRecreate: handleBeforeRecreate,
      });
      state.coordinator = coordinator;
      bindCallbacksForGeneration(state, coordinator, generation);
      publishContext();

      void coordinator.start().catch((error) => {
        if (!state.cancelled) {
          useReadModelStatusStore.getState().setError(toError(error));
        }
      });
    } catch (error) {
      if (state.cancelled) return;
      useReadModelStatusStore.getState().setError(toError(error));
      publishContext();
    }
  };

  return {
    start: () => {
      void openAndStart();
    },
    dispose: () => {
      state.cancelled = true;
      state.unregisterCallbacks?.();
      state.unregisterCallbacks = null;
      void closeSessionResources(state.coordinator, state.repository).catch(
        () => {},
      );
    },
  };
};
