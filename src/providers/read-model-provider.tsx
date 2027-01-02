import { createReadModelSession } from "@/features/read-model/coordinator/read-model-session";
import { ReadModelContext } from "@/features/read-model/hooks/use-read-model-context";
import type { ReadModelContextValue } from "@/features/read-model/models/coordinator";
import { type FC, type PropsWithChildren, useEffect, useState } from "react";

const noopRetryScope = async (): Promise<void> => {};

const INITIAL_CONTEXT_VALUE: ReadModelContextValue = {
  repository: null,
  coordinator: null,
  generation: 0,
  retryScope: noopRetryScope,
};

// mount the sqlite read-model session and expose generation-scoped context to consumers
export const ReadModelProvider: FC<PropsWithChildren> = ({ children }) => {
  const [contextValue, setContextValue] = useState<ReadModelContextValue>(
    INITIAL_CONTEXT_VALUE,
  );

  useEffect(() => {
    const session = createReadModelSession(setContextValue);
    session.start();
    return session.dispose;
  }, []);

  return (
    <ReadModelContext.Provider value={contextValue}>
      {children}
    </ReadModelContext.Provider>
  );
};
