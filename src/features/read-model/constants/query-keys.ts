import type {
  MaturityEventsQueryParams,
  PortfolioFilterKey,
  PortfolioInstrumentsQueryParams,
} from "@/database/models/repository";

const RM_ROOT_KEY = "rm" as const;

interface NormalizedPortfolioInstrumentsParams {
  readonly filter: PortfolioFilterKey;
  readonly search: string;
}

export const normalizePortfolioInstrumentsParams = (
  params?: PortfolioInstrumentsQueryParams,
): NormalizedPortfolioInstrumentsParams => ({
  filter: params?.filter ?? "all",
  search: (params?.search ?? "").trim().toLowerCase(),
});

export const rmKeys = {
  all: [RM_ROOT_KEY] as const,
  sim: {
    all: [RM_ROOT_KEY, "sim"] as const,
    filterCounts: () => [RM_ROOT_KEY, "sim", "filter-counts"] as const,
  },
  fx: {
    all: [RM_ROOT_KEY, "fx"] as const,
    portfolioSummary: () => [RM_ROOT_KEY, "fx", "portfolio-summary"] as const,
    portfolioInstruments: (params?: PortfolioInstrumentsQueryParams) => {
      const normalized = normalizePortfolioInstrumentsParams(params);
      return [
        RM_ROOT_KEY,
        "fx",
        "portfolio-instruments",
        normalized.filter,
        normalized.search,
      ] as const;
    },
    forecastSeries: (months: number) =>
      [RM_ROOT_KEY, "fx", "forecast-series", months] as const,
    maturityEvents: (params?: MaturityEventsQueryParams) =>
      [RM_ROOT_KEY, "fx", "maturity-events", params?.upToDate ?? null] as const,
  },
} as const;

export const isReadModelQueryKey = (queryKey: readonly unknown[]): boolean =>
  queryKey[0] === rmKeys.all[0];
