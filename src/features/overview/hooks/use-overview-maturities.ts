import type {
  MaturityEventRow,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import type { OverviewMaturitiesState } from "@/features/overview/models/overview";
import {
  computeMaturityQueryEndDate,
  hasUrgentMaturityIndicator,
  splitMaturityEvents,
} from "@/features/overview/utils/projection-series";
import { useMaturityEvents } from "@/features/read-model/hooks/use-maturity-events";
import {
  useCalculationAnchorDate,
  useHorizonMonths,
} from "@/hooks/use-portfolio";

const EMPTY_MATURITY_EVENTS: readonly MaturityEventRow[] = [];

// provide horizon-scoped maturity buckets and the 30-day urgent bell flag, degrading safely on query error
export const useOverviewMaturities = (
  summary?: PortfolioSummaryReadModel,
  chartHorizonMonths?: number,
): OverviewMaturitiesState => {
  const anchorDate = useCalculationAnchorDate();
  const horizonMonths = useHorizonMonths();
  const maturityQuery = useMaturityEvents({
    upToDate: computeMaturityQueryEndDate(anchorDate, horizonMonths),
  });

  const maturityEvents = maturityQuery.isError
    ? EMPTY_MATURITY_EVENTS
    : (maturityQuery.data?.rows ?? EMPTY_MATURITY_EVENTS);
  const { byMonth, forBell } = splitMaturityEvents(
    maturityEvents,
    anchorDate,
    chartHorizonMonths ?? horizonMonths,
  );
  const hasUrgentMaturity = summary
    ? hasUrgentMaturityIndicator(summary, forBell)
    : forBell.length > 0;

  return { byMonth, hasUrgentMaturity };
};
