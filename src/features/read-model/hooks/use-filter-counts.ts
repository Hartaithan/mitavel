import type { FilterCountsReadModel } from "@/database/models/repository";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import { useReadModelDbGeneration } from "@/features/read-model/hooks/use-read-model-context";
import { useReadModelQuery } from "@/features/read-model/hooks/use-read-model-query";
import type { UseQueryResult } from "@tanstack/react-query";

export const useFilterCounts = (): UseQueryResult<
  FilterCountsReadModel,
  Error
> => {
  const generation = useReadModelDbGeneration();
  return useReadModelQuery({
    scope: "forecast",
    queryKey: rmKeys.sim.filterCounts(generation),
    queryFn: (repo) => repo.queryFilterCounts(),
  });
};
