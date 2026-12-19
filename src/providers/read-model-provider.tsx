import { openReadModelRepository } from "@/database/repository";
import { createProjectionCoordinator } from "@/features/read-model/coordinator/projection-coordinator";
import {
  getQueryClient,
  registerReadModelQueryCallbacks,
} from "@/features/read-model/coordinator/query-client";
import { ReadModelContext } from "@/features/read-model/hooks/use-read-model-context";
import type {
  ProjectionCoordinator,
  ReadModelContextValue,
} from "@/features/read-model/models/coordinator";
import { useReadModelStatusStore } from "@/features/read-model/store/status-store";
import { toError } from "@/utils/errors";
import { type FC, type PropsWithChildren, useEffect, useState } from "react";

const CLOSE_WAIT_TIMEOUT_MS = 2_000;

const INITIAL_CONTEXT_VALUE: ReadModelContextValue = {
  repository: null,
  coordinator: null,
};

type OpenedReadModelRepository = Awaited<
  ReturnType<typeof openReadModelRepository>
>;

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
const disposeReadModel = async (
  coordinator: ProjectionCoordinator | null,
  repository: OpenedReadModelRepository | null,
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

// open the sqlite read-model repository, start its coordinator, and provide both via context
export const ReadModelProvider: FC<PropsWithChildren> = ({ children }) => {
  const [contextValue, setContextValue] = useState<ReadModelContextValue>(
    INITIAL_CONTEXT_VALUE,
  );

  useEffect(() => {
    let cancelled = false;
    let activeRepository: OpenedReadModelRepository | null = null;
    let activeCoordinator: ProjectionCoordinator | null = null;
    let unregisterCallbacks: (() => void) | null = null;
    const queryClient = getQueryClient();

    const initialize = async (): Promise<void> => {
      try {
        useReadModelStatusStore.getState().setHydrating();
        const repository = await openReadModelRepository();
        if (cancelled) {
          void repository.close();
          return;
        }
        activeRepository = repository;
        const coordinator = createProjectionCoordinator({
          repository,
          queryClient,
        });
        activeCoordinator = coordinator;
        unregisterCallbacks = registerReadModelQueryCallbacks({
          onError: () => {
            void coordinator.recoverFromCorruption();
          },
          onSuccess: () => coordinator.notifyQuerySuccess(),
        });
        setContextValue({ repository, coordinator });
        void coordinator.start().catch((error) => {
          if (!cancelled) {
            useReadModelStatusStore.getState().setError(toError(error));
          }
        });
      } catch (error) {
        if (!cancelled) {
          useReadModelStatusStore.getState().setError(toError(error));
        }
      }
    };

    void initialize();

    return () => {
      cancelled = true;
      unregisterCallbacks?.();
      unregisterCallbacks = null;
      void disposeReadModel(activeCoordinator, activeRepository).catch(
        () => {},
      );
    };
  }, []);

  return (
    <ReadModelContext.Provider value={contextValue}>
      {children}
    </ReadModelContext.Provider>
  );
};
