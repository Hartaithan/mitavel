import type {
  PortfolioHeaderFormatter,
  PortfolioLifecycleCounts,
} from "@/features/portfolio/models/portfolio";
import type { I18n } from "@/i18n/models/i18n";

const formatInstrumentCounts = (
  counts: PortfolioLifecycleCounts,
  i18n: I18n,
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

export const createPortfolioHeaderFormatter =
  (i18n: I18n): PortfolioHeaderFormatter =>
  (totalCount, counts, ruleCount) => {
    if (totalCount === 0 && ruleCount === 0) {
      return i18n.t("portfolio.header.emptySubtitle");
    }
    if (ruleCount === 0) {
      return formatInstrumentCounts(counts, i18n);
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
    return `${formatInstrumentCounts(counts, i18n)} · ${rulesLabel}`;
  };
