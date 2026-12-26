import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import { createPortfolioHeaderFormatter } from "@/features/portfolio/utils/portfolio-header";
import { getI18n } from "@/i18n/i18n";

const formatEn = createPortfolioHeaderFormatter(getI18n("en"));
const formatRu = createPortfolioHeaderFormatter(getI18n("ru"));
const EMPTY_COUNTS: PortfolioLifecycleCounts = {
  active: 0,
  planned: 0,
  matured: 0,
};

describe("portfolio header formatter factory", () => {
  it("formats empty portfolio subtitle in en and ru", () => {
    expect(formatEn(0, EMPTY_COUNTS, 0)).toBe("No instruments added yet");
    expect(formatRu(0, EMPTY_COUNTS, 0)).toBe("Инструменты еще не добавлены");
  });

  it("formats active-only, planned-only, and active+planned instrument counts without rules", () => {
    expect(formatEn(2, { active: 2, planned: 0, matured: 0 }, 0)).toBe(
      "2 active",
    );
    expect(formatEn(1, { active: 0, planned: 1, matured: 0 }, 0)).toBe(
      "1 planned",
    );
    expect(formatEn(3, { active: 2, planned: 1, matured: 0 }, 0)).toBe(
      "2 active · 1 planned",
    );

    expect(formatRu(1, { active: 1, planned: 0, matured: 0 }, 0)).toBe(
      "1 активный",
    );
    expect(formatRu(3, { active: 0, planned: 3, matured: 0 }, 0)).toBe(
      "3 плановых",
    );
    expect(formatRu(4, { active: 2, planned: 2, matured: 0 }, 0)).toBe(
      "2 активн. · 2 план.",
    );
  });

  it("formats rules-only and combined instruments+rules subtitles in en and ru", () => {
    expect(formatEn(0, EMPTY_COUNTS, 1)).toBe("1 rule");
    expect(formatEn(0, EMPTY_COUNTS, 3)).toBe("3 rules");
    expect(formatEn(2, { active: 2, planned: 0, matured: 0 }, 1)).toBe(
      "2 active · 1 rule",
    );
    expect(formatEn(1, { active: 0, planned: 1, matured: 0 }, 2)).toBe(
      "1 planned · 2 rules",
    );
    expect(formatEn(3, { active: 2, planned: 1, matured: 0 }, 2)).toBe(
      "2 active · 1 planned · 2 rules",
    );

    expect(formatRu(0, EMPTY_COUNTS, 1)).toBe("1 правило");
    expect(formatRu(0, EMPTY_COUNTS, 2)).toBe("2 правила");
    expect(formatRu(0, EMPTY_COUNTS, 5)).toBe("5 правил");
    expect(formatRu(2, { active: 2, planned: 0, matured: 0 }, 3)).toBe(
      "2 активных · 3 правила",
    );
    expect(formatRu(3, { active: 2, planned: 1, matured: 0 }, 5)).toBe(
      "2 активн. · 1 план. · 5 правил",
    );
  });
});
