import type { FilterCountsReadModel } from "@/database/models/repository";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import { useReadModelQuery } from "@/features/read-model/hooks/use-read-model-query";
import type { UseQueryResult } from "@tanstack/react-query";

export const useFilterCounts = (): UseQueryResult<
  FilterCountsReadModel,
  Error
> =>
  useReadModelQuery({
    queryKey: rmKeys.sim.filterCounts(),
    queryFn: (repo) => repo.queryFilterCounts(),
  });
