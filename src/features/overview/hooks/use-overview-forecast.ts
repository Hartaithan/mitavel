import { useOverviewMaturities } from "@/features/overview/hooks/use-overview-maturities";
import type {
  MonthlyBasis,
  OverviewForecastErrorState,
  OverviewForecastLoadingState,
  OverviewForecastState,
  ProjectionMetric,
} from "@/features/overview/models/overview";
import {
  buildCapitalSeries,
  buildHorizonSummary,
  buildMonthlySeries,
} from "@/features/overview/utils/projection-series";
import { useForecastSeries } from "@/features/read-model/hooks/use-forecast-series";
import { usePortfolioSummary } from "@/features/read-model/hooks/use-portfolio-summary";
import { useReadModelStatus } from "@/features/read-model/hooks/use-read-model-status";
import {
  useCalculationAnchorDate,
  useHorizonMonths,
} from "@/hooks/use-portfolio";

const LOADING_STATE: OverviewForecastLoadingState = { kind: "loading" };
const ERROR_STATE: OverviewForecastErrorState = { kind: "error" };

// derive the active chart series, horizon summary, and loading/error status for the forecast slice
export const useOverviewForecast = (
  metric: ProjectionMetric,
  monthlyBasis: MonthlyBasis,
): OverviewForecastState => {
  const anchorDate = useCalculationAnchorDate();
  const horizonMonths = useHorizonMonths();
  const readModelStatus = useReadModelStatus();
  const summaryQuery = usePortfolioSummary();
  const forecastQuery = useForecastSeries(horizonMonths);
  const { byMonth } = useOverviewMaturities();

  if (readModelStatus === "error") {
    return ERROR_STATE;
  }

  const summary = summaryQuery.data;
  const forecastRows = forecastQuery.data?.rows;

  if (summary && forecastRows && forecastRows.length > 0) {
    const horizonSummary = buildHorizonSummary(
      summary,
      forecastRows,
      anchorDate,
    );
    const points =
      metric === "capital"
        ? buildCapitalSeries(summary, forecastRows, anchorDate, byMonth)
        : buildMonthlySeries(forecastRows, monthlyBasis, byMonth);

    return {
      kind: "ready",
      anchorDate,
      horizonMonths,
      summary,
      endMonthKey: horizonSummary.endMonthKey,
      points,
      horizonSummary,
      isStaleError: summaryQuery.isError || forecastQuery.isError,
    };
  }

  if (
    summaryQuery.isError ||
    forecastQuery.isError ||
    (forecastRows !== undefined && forecastRows.length === 0)
  ) {
    return ERROR_STATE;
  }

  return LOADING_STATE;
};
