import type {
  MaturityEventsQueryParams,
  NormalizedPortfolioInstrumentsParams,
  PortfolioInstrumentsQueryParams,
} from "@/database/models/repository";

const RM_ROOT_KEY = "rm" as const;

export const normalizePortfolioInstrumentsParams = (
  params?: PortfolioInstrumentsQueryParams,
): NormalizedPortfolioInstrumentsParams => ({
  filter: params?.filter ?? "all",
  search: (params?.search ?? "").trim().toLowerCase(),
});

export const rmKeys = {
  all: [RM_ROOT_KEY] as const,
  draft: {
    all: [RM_ROOT_KEY, "draft"] as const,
    meta: (generation = 0) =>
      [RM_ROOT_KEY, "draft", generation, "meta"] as const,
    instrumentCount: (generation = 0) =>
      [RM_ROOT_KEY, "draft", generation, "instrument-count"] as const,
    upcomingMaturityExists: (generation = 0) =>
      [RM_ROOT_KEY, "draft", generation, "upcoming-maturity-exists"] as const,
    cashFlowRules: (locale: string, generation = 0) =>
      [RM_ROOT_KEY, "draft", generation, "cash-flow-rules", locale] as const,
  },
  sim: {
    all: [RM_ROOT_KEY, "sim"] as const,
    filterCounts: (generation = 0) =>
      [RM_ROOT_KEY, "sim", generation, "filter-counts"] as const,
  },
  fx: {
    all: [RM_ROOT_KEY, "fx"] as const,
    snapshot: (generation = 0) =>
      [RM_ROOT_KEY, "fx", generation, "snapshot"] as const,
    portfolioSummary: (generation = 0) =>
      [RM_ROOT_KEY, "fx", generation, "portfolio-summary"] as const,
    portfolioInstrumentsPrefix: (generation = 0) =>
      [RM_ROOT_KEY, "fx", generation, "portfolio-instruments"] as const,
    portfolioInstruments: (
      params?: PortfolioInstrumentsQueryParams,
      generation = 0,
    ) => {
      const normalized = normalizePortfolioInstrumentsParams(params);
      return [
        RM_ROOT_KEY,
        "fx",
        generation,
        "portfolio-instruments",
        normalized.filter,
        normalized.search,
      ] as const;
    },
    forecastSeriesPrefix: (generation = 0) =>
      [RM_ROOT_KEY, "fx", generation, "forecast-series"] as const,
    forecastSeries: (months: number, generation = 0) =>
      [RM_ROOT_KEY, "fx", generation, "forecast-series", months] as const,
    overviewPrefix: (generation = 0) =>
      [RM_ROOT_KEY, "fx", generation, "overview"] as const,
    overview: (locale: string, generation = 0) =>
      [RM_ROOT_KEY, "fx", generation, "overview", locale] as const,
    maturityEvents: (params?: MaturityEventsQueryParams, generation = 0) =>
      [
        RM_ROOT_KEY,
        "fx",
        generation,
        "maturity-events",
        params?.upToDate ?? null,
      ] as const,
  },
} as const;

export const isReadModelQueryKey = (queryKey: readonly unknown[]): boolean =>
  queryKey[0] === rmKeys.all[0];

export const getReadModelQueryGeneration = (
  queryKey: readonly unknown[],
): number | null =>
  isReadModelQueryKey(queryKey) && typeof queryKey[2] === "number"
    ? queryKey[2]
    : null;
