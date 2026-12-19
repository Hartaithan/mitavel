import type { ReadModelRepository } from "@/database/models/repository";
import { useReadModelRepository } from "@/features/read-model/hooks/use-read-model-context";
import { useReadModelStatus } from "@/features/read-model/hooks/use-read-model-status";
import {
  keepPreviousData,
  useQuery,
  type QueryKey,
  type UseQueryResult,
} from "@tanstack/react-query";
import { useIsFocused } from "expo-router";

interface UseReadModelQueryOptions<TData> {
  readonly queryKey: QueryKey;
  readonly queryFn: (repository: ReadModelRepository) => Promise<TData>;
}

// gate sqlite reads until hydration finishes, pause inactive tabs, and retain previous snapshot during transitions
export const useReadModelQuery = <TData>({
  queryKey,
  queryFn,
}: UseReadModelQueryOptions<TData>): UseQueryResult<TData, Error> => {
  const repository = useReadModelRepository();
  const status = useReadModelStatus();
  const isFocused = useIsFocused();
  return useQuery<TData, Error>({
    queryKey,
    queryFn: () => {
      if (repository === null) {
        throw new Error("ReadModelRepository is not initialized");
      }
      return queryFn(repository);
    },
    enabled: status === "ready" && repository !== null,
    subscribed: isFocused,
    placeholderData: keepPreviousData,
  });
};
