import type { ReadModelRepository } from "@/database/models/repository";
import type { ReadModelContextValue } from "@/features/read-model/models/coordinator";
import type { ReadModelScope } from "@/features/read-model/models/status";
import { createContext, useContext } from "react";

export const ReadModelContext = createContext<ReadModelContextValue | null>(
  null,
);

export const useReadModelContext = (): ReadModelContextValue => {
  const value = useContext(ReadModelContext);
  if (value === null) {
    throw new Error(
      "useReadModelContext must be used within ReadModelProvider",
    );
  }
  return value;
};

export const useReadModelRepository = (): ReadModelRepository | null =>
  useReadModelContext().repository;

export const useReadModelDbGeneration = (): number =>
  useReadModelContext().generation;

export const useReadModelRetryScope = (): ((
  scope: ReadModelScope,
) => Promise<void>) => useReadModelContext().retryScope;
