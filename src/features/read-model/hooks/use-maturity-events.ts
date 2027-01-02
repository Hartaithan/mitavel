import type {
  MaturityEventsQueryParams,
  MaturityEventsReadModel,
} from "@/database/models/repository";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import { useReadModelDbGeneration } from "@/features/read-model/hooks/use-read-model-context";
import { useReadModelQuery } from "@/features/read-model/hooks/use-read-model-query";
import type { UseQueryResult } from "@tanstack/react-query";

export const useMaturityEvents = (
  params?: MaturityEventsQueryParams,
): UseQueryResult<MaturityEventsReadModel, Error> => {
  const generation = useReadModelDbGeneration();
  return useReadModelQuery({
    scope: "forecast",
    queryKey: rmKeys.fx.maturityEvents(params, generation),
    queryFn: (repo) => repo.queryMaturityEvents(params),
  });
};
