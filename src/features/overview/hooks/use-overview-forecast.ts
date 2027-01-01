import { useOverviewMaturities } from "@/features/overview/hooks/use-overview-maturities";
import type { OverviewForecastState } from "@/features/overview/models/overview";
import { buildHorizonSummary } from "@/features/overview/utils/projection-series";
import { useForecastSeries } from "@/features/read-model/hooks/use-forecast-series";
import { usePortfolioSummary } from "@/features/read-model/hooks/use-portfolio-summary";
import { useReadModelStatus } from "@/features/read-model/hooks/use-read-model-status";
import {
  useCalculationAnchorDate,
  useHorizonMonths,
} from "@/hooks/use-portfolio";

// derive aligned forecast rows, horizon summary, maturity buckets, and loading/error status
export const useOverviewForecast = (): OverviewForecastState => {
  const anchorDate = useCalculationAnchorDate();
  const horizonMonths = useHorizonMonths();
  const readModelStatus = useReadModelStatus();
  const summaryQuery = usePortfolioSummary();
  const forecastQuery = useForecastSeries(horizonMonths);
  const summary = summaryQuery.data;
  const forecastData = forecastQuery.data;
  const forecastRows = forecastData?.rows;
  const { byMonth, hasUrgentMaturity } = useOverviewMaturities(
    summary,
    forecastRows && forecastRows.length > 0
      ? forecastRows.length
      : horizonMonths,
  );

  if (readModelStatus === "error") {
    return { kind: "error", hasUrgentMaturity };
  }

  const isCurrencyAligned =
    summary !== undefined &&
    forecastData !== undefined &&
    summary.displayCurrency === forecastData.displayCurrency;

  if (
    isCurrencyAligned &&
    forecastRows !== undefined &&
    forecastRows.length > 0
  ) {
    const horizonSummary = buildHorizonSummary(
      summary,
      forecastRows,
      anchorDate,
    );

    return {
      kind: "ready",
      hasUrgentMaturity,
      anchorDate,
      horizonMonths,
      summary,
      forecastRows,
      maturityEventsByMonth: byMonth,
      horizonSummary,
      isStaleError: summaryQuery.isError || forecastQuery.isError,
    };
  }

  if (
    summaryQuery.isError ||
    forecastQuery.isError ||
    (forecastRows !== undefined && forecastRows.length === 0)
  ) {
    return { kind: "error", hasUrgentMaturity };
  }

  return { kind: "loading", hasUrgentMaturity };
};
