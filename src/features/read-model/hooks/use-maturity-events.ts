import type {
  MaturityEventsQueryParams,
  MaturityEventsReadModel,
} from "@/database/models/repository";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import { useReadModelQuery } from "@/features/read-model/hooks/use-read-model-query";
import type { UseQueryResult } from "@tanstack/react-query";

export const useMaturityEvents = (
  params?: MaturityEventsQueryParams,
): UseQueryResult<MaturityEventsReadModel, Error> =>
  useReadModelQuery({
    queryKey: rmKeys.fx.maturityEvents(params),
    queryFn: (repo) => repo.queryMaturityEvents(params),
  });
