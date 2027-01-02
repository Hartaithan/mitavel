import type { ReadModelRepository } from "@/database/models/repository";
import { useReadModelRepository } from "@/features/read-model/hooks/use-read-model-context";
import { useReadModelGate } from "@/features/read-model/hooks/use-read-model-status";
import type { ReadModelScope } from "@/features/read-model/models/status";
import {
  skipToken,
  useQuery,
  type QueryKey,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

interface UseReadModelQueryOptions<TData> {
  readonly scope?: ReadModelScope;
  readonly queryKey: QueryKey;
  readonly queryFn: (repository: ReadModelRepository) => Promise<TData>;
  readonly enabled?: boolean;
}

// gate sqlite reads on scoped readiness via skipToken and pause subscriptions on hidden tabs
export const useReadModelQuery = <TData>({
  scope = "forecast",
  queryKey,
  queryFn,
  enabled = true,
}: UseReadModelQueryOptions<TData>): UseQueryResult<TData, Error> => {
  const repository = useReadModelRepository();
  const gate = useReadModelGate(scope);
  const isFocused = useIsFocused();
  const canExecute = enabled && gate.kind === "ready" && repository !== null;

  return useQuery<TData, Error>({
    queryKey,
    queryFn: canExecute ? () => queryFn(repository) : skipToken,
    subscribed: isFocused,
  });
};
