import { PortfolioSummaryStrip } from "@/features/portfolio/components/portfolio-summary-strip";
import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import { createEmptySummary } from "@/features/portfolio/utils/screen-utils";
import { usePortfolioSummary } from "@/features/read-model/hooks/use-portfolio-summary";
import { useDisplayCurrency } from "@/hooks/use-currency";
import type { FC } from "react";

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

  if (summaryQuery.isError || summaryQuery.data === undefined) return null;

  return (
    <PortfolioSummaryStrip
      summary={summaryQuery.data}
      counts={lifecycleCounts}
    />
  );
};
