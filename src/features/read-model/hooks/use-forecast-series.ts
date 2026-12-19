import type { ForecastSeriesReadModel } from "@/database/models/repository";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import { useReadModelQuery } from "@/features/read-model/hooks/use-read-model-query";
import type { UseQueryResult } from "@tanstack/react-query";

export const useForecastSeries = (
  months: number,
): UseQueryResult<ForecastSeriesReadModel, Error> =>
  useReadModelQuery({
    queryKey: rmKeys.fx.forecastSeries(months),
    queryFn: (repo) => repo.queryForecastSeries(months),
  });
