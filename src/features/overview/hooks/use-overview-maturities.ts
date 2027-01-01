import type { MaturityEventRow } from "@/database/models/repository";
import type { OverviewMaturitiesState } from "@/features/overview/models/overview";
import {
  computeMaturityQueryEndDate,
  hasUrgentMaturityIndicator,
  splitMaturityEvents,
} from "@/features/overview/utils/projection-series";
import { useMaturityEvents } from "@/features/read-model/hooks/use-maturity-events";
import { usePortfolioSummary } from "@/features/read-model/hooks/use-portfolio-summary";
import {
  useCalculationAnchorDate,
  useHorizonMonths,
} from "@/hooks/use-portfolio";

const EMPTY_MATURITY_EVENTS: readonly MaturityEventRow[] = [];

// provide horizon-scoped maturity buckets and the 30-day urgent bell flag, degrading safely on query error
export const useOverviewMaturities = (): OverviewMaturitiesState => {
  const anchorDate = useCalculationAnchorDate();
  const horizonMonths = useHorizonMonths();
  const summaryQuery = usePortfolioSummary();
  const maturityQuery = useMaturityEvents({
    upToDate: computeMaturityQueryEndDate(anchorDate, horizonMonths),
  });

  const maturityEvents = maturityQuery.isError
    ? EMPTY_MATURITY_EVENTS
    : (maturityQuery.data?.rows ?? EMPTY_MATURITY_EVENTS);
  const { byMonth, forBell } = splitMaturityEvents(
    maturityEvents,
    anchorDate,
    horizonMonths,
  );
  const hasUrgentMaturity = summaryQuery.data
    ? hasUrgentMaturityIndicator(summaryQuery.data, forBell)
    : forBell.length > 0;

  return { byMonth, hasUrgentMaturity };
};
