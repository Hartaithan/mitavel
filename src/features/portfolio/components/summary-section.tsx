import type { PortfolioSummaryReadModel } from "@/database/models/repository";
import {
  ReadErrorBanner,
  SummaryLoadingState,
} from "@/features/portfolio/components/empty-states";
import { PortfolioSummaryStrip } from "@/features/portfolio/components/portfolio-summary-strip";
import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import { usePortfolioSummary } from "@/features/read-model/hooks/use-portfolio-summary";
import { useDisplayCurrency } from "@/hooks/use-currency";
import type { CurrencyCode } from "@/models/currency";
import type { FC } from "react";

const createEmptySummary = (
  displayCurrency: CurrencyCode,
): PortfolioSummaryReadModel => ({
  displayCurrency,
  totalActiveCapital: 0,
  monthlyPassiveIncome: 0,
  weightedNominalRate: 0,
  idleCapital: 0,
  perCurrencyRates: [],
});

interface SummarySectionProps {
  readonly isEmpty: boolean;
  readonly lifecycleCounts: PortfolioLifecycleCounts;
}

export const SummarySection: FC<SummarySectionProps> = ({
  isEmpty,
  lifecycleCounts,
}) => {
  const summaryQuery = usePortfolioSummary();
  const displayCurrency = useDisplayCurrency();

  if (isEmpty) {
    return (
      <PortfolioSummaryStrip
        summary={createEmptySummary(displayCurrency)}
        counts={lifecycleCounts}
      />
    );
  }

  if (summaryQuery.data !== undefined) {
    return (
      <>
        {summaryQuery.isError && <ReadErrorBanner />}
        <PortfolioSummaryStrip
          summary={summaryQuery.data}
          counts={lifecycleCounts}
        />
      </>
    );
  }

  if (summaryQuery.isError) return <ReadErrorBanner />;

  return <SummaryLoadingState />;
};
