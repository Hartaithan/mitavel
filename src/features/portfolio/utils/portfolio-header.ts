import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import type { Translator } from "@/i18n/models/translation";

const formatInstrumentCounts = (
  counts: PortfolioLifecycleCounts,
  t: Translator,
): string => {
  if (counts.active > 0 && counts.planned > 0) {
    return t("portfolio.header.summarySubtitle", {
      active: counts.active,
      planned: counts.planned,
    });
  }
  if (counts.planned > 0) {
    return t("portfolio.header.plannedCount", { count: counts.planned });
  }
  return t("portfolio.header.activeCount", { count: counts.active });
};

export const formatPortfolioHeaderSubtitle = (
  totalCount: number,
  counts: PortfolioLifecycleCounts,
  ruleCount: number,
  t: Translator,
): string => {
  if (totalCount === 0 && ruleCount === 0) {
    return t("portfolio.header.emptySubtitle");
  }
  if (ruleCount === 0) {
    return formatInstrumentCounts(counts, t);
  }

  const rulesLabel = t("portfolio.header.rulesCount", { count: ruleCount });
  if (totalCount === 0) return rulesLabel;
  if (counts.active > 0 && counts.planned > 0) {
    return t("portfolio.header.summaryWithRulesSubtitle", {
      active: counts.active,
      planned: counts.planned,
      rules: rulesLabel,
    });
  }
  return `${formatInstrumentCounts(counts, t)} · ${rulesLabel}`;
};
