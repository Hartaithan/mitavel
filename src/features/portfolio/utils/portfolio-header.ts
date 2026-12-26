import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import type { I18n } from "@/i18n/models/i18n";

const formatInstrumentCounts = (
  i18n: I18n,
  counts: PortfolioLifecycleCounts,
): string => {
  if (counts.active > 0 && counts.planned > 0) {
    return i18n.t("portfolio.header.summarySubtitle", {
      active: counts.active,
      planned: counts.planned,
    });
  }
  if (counts.planned > 0) {
    return i18n.t("portfolio.header.plannedCount", { count: counts.planned });
  }
  return i18n.t("portfolio.header.activeCount", { count: counts.active });
};

export const formatPortfolioHeaderSubtitle = (
  i18n: I18n,
  totalCount: number,
  counts: PortfolioLifecycleCounts,
  ruleCount: number,
): string => {
  if (totalCount === 0 && ruleCount === 0) {
    return i18n.t("portfolio.header.emptySubtitle");
  }
  if (ruleCount === 0) {
    return formatInstrumentCounts(i18n, counts);
  }

  const rulesLabel = i18n.t("portfolio.header.rulesCount", {
    count: ruleCount,
  });
  if (totalCount === 0) return rulesLabel;
  if (counts.active > 0 && counts.planned > 0) {
    return i18n.t("portfolio.header.summaryWithRulesSubtitle", {
      active: counts.active,
      planned: counts.planned,
      rules: rulesLabel,
    });
  }
  return `${formatInstrumentCounts(i18n, counts)} · ${rulesLabel}`;
};
