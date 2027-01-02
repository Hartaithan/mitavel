import type {
  PortfolioInstrumentsQueryParams,
  PortfolioInstrumentsReadModel,
} from "@/database/models/repository";
import {
  normalizePortfolioInstrumentsParams,
  rmKeys,
} from "@/features/read-model/constants/query-keys";
import { useReadModelDbGeneration } from "@/features/read-model/hooks/use-read-model-context";
import { useReadModelQuery } from "@/features/read-model/hooks/use-read-model-query";
import type { UseQueryResult } from "@tanstack/react-query";

export const usePortfolioInstruments = (
  params?: PortfolioInstrumentsQueryParams,
): UseQueryResult<PortfolioInstrumentsReadModel, Error> => {
  const generation = useReadModelDbGeneration();
  const normalized = normalizePortfolioInstrumentsParams(params);
  return useReadModelQuery({
    scope: "forecast",
    queryKey: rmKeys.fx.portfolioInstruments(normalized, generation),
    queryFn: (repo) => repo.queryPortfolioInstruments(normalized),
  });
};
