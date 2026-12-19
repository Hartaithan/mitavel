import type {
  PortfolioInstrumentsQueryParams,
  PortfolioInstrumentsReadModel,
} from "@/database/models/repository";
import {
  normalizePortfolioInstrumentsParams,
  rmKeys,
} from "@/features/read-model/constants/query-keys";
import { useReadModelQuery } from "@/features/read-model/hooks/use-read-model-query";
import type { UseQueryResult } from "@tanstack/react-query";

export const usePortfolioInstruments = (
  params?: PortfolioInstrumentsQueryParams,
): UseQueryResult<PortfolioInstrumentsReadModel, Error> => {
  const normalized = normalizePortfolioInstrumentsParams(params);
  return useReadModelQuery({
    queryKey: rmKeys.fx.portfolioInstruments(normalized),
    queryFn: (repo) => repo.queryPortfolioInstruments(normalized),
  });
};
