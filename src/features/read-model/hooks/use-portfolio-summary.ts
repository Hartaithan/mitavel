import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import { rmKeys } from "@/features/read-model/constants/query-keys";
import { useReadModelQuery } from "@/features/read-model/hooks/use-read-model-query";
import type { UseQueryResult } from "@tanstack/react-query";

export const usePortfolioSummary = (): UseQueryResult<
  PortfolioSummaryReadModel,
  Error
> =>
  useReadModelQuery({
    queryKey: rmKeys.fx.portfolioSummary(),
    queryFn: (repo) => repo.queryPortfolioSummary(),
  });
