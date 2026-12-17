import type { PortfolioMetricsResult } from "@/features/portfolio/models/portfolio";
import { computePortfolioMetrics } from "@/features/portfolio/utils/portfolio-metrics";
import { runPortfolioProjection } from "@/features/projection-engine/engine/portfolio-projection";
import { useDisplayCurrency, useFxRates } from "@/hooks/use-currency";
import { useWorkingDraft } from "@/hooks/use-portfolio";
import { useMemo } from "react";

// compute memoized portfolio summary and per-instrument metrics from working draft and currency settings
export const usePortfolioMetrics = (): PortfolioMetricsResult => {
  const workingDraft = useWorkingDraft();
  const displayCurrency = useDisplayCurrency();
  const fxRates = useFxRates();

  return useMemo(() => {
    const projection = runPortfolioProjection({
      instruments: workingDraft.instruments,
      cashFlowRules: workingDraft.cashFlowRules,
      calculationAnchorDate: workingDraft.calculationAnchorDate,
      horizonMonths: workingDraft.horizonMonths,
      displayCurrency,
      fxRates,
    });
    return computePortfolioMetrics(projection, workingDraft);
  }, [workingDraft, displayCurrency, fxRates]);
};
