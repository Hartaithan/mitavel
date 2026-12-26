import type { PortfolioLifecycleCounts } from "@/features/portfolio/models/portfolio";
import { formatPortfolioHeaderSubtitle } from "@/features/portfolio/utils/portfolio-header";
import { getI18n } from "@/i18n/i18n";

const enI18n = getI18n("en");
const ruI18n = getI18n("ru");
const EMPTY_COUNTS: PortfolioLifecycleCounts = {
  active: 0,
  planned: 0,
  matured: 0,
};

describe("formatPortfolioHeaderSubtitle", () => {
  it("formats empty portfolio subtitle in en and ru", () => {
    expect(formatPortfolioHeaderSubtitle(enI18n, 0, EMPTY_COUNTS, 0)).toBe(
      "No instruments added yet",
    );
    expect(formatPortfolioHeaderSubtitle(ruI18n, 0, EMPTY_COUNTS, 0)).toBe(
      "Инструменты еще не добавлены",
    );
  });

  it("formats active-only, planned-only, and active+planned instrument counts without rules", () => {
    expect(
      formatPortfolioHeaderSubtitle(
        enI18n,
        2,
        { active: 2, planned: 0, matured: 0 },
        0,
      ),
    ).toBe("2 active");
    expect(
      formatPortfolioHeaderSubtitle(
        enI18n,
        1,
        { active: 0, planned: 1, matured: 0 },
        0,
      ),
    ).toBe("1 planned");
    expect(
      formatPortfolioHeaderSubtitle(
        enI18n,
        3,
        { active: 2, planned: 1, matured: 0 },
        0,
      ),
    ).toBe("2 active · 1 planned");

    expect(
      formatPortfolioHeaderSubtitle(
        ruI18n,
        1,
        { active: 1, planned: 0, matured: 0 },
        0,
      ),
    ).toBe("1 активный");
    expect(
      formatPortfolioHeaderSubtitle(
        ruI18n,
        3,
        { active: 0, planned: 3, matured: 0 },
        0,
      ),
    ).toBe("3 плановых");
    expect(
      formatPortfolioHeaderSubtitle(
        ruI18n,
        4,
        { active: 2, planned: 2, matured: 0 },
        0,
      ),
    ).toBe("2 активн. · 2 план.");
  });

  it("formats rules-only and combined instruments+rules subtitles in en and ru", () => {
    expect(formatPortfolioHeaderSubtitle(enI18n, 0, EMPTY_COUNTS, 1)).toBe(
      "1 rule",
    );
    expect(formatPortfolioHeaderSubtitle(enI18n, 0, EMPTY_COUNTS, 3)).toBe(
      "3 rules",
    );
    expect(
      formatPortfolioHeaderSubtitle(
        enI18n,
        2,
        { active: 2, planned: 0, matured: 0 },
        1,
      ),
    ).toBe("2 active · 1 rule");
    expect(
      formatPortfolioHeaderSubtitle(
        enI18n,
        1,
        { active: 0, planned: 1, matured: 0 },
        2,
      ),
    ).toBe("1 planned · 2 rules");
    expect(
      formatPortfolioHeaderSubtitle(
        enI18n,
        3,
        { active: 2, planned: 1, matured: 0 },
        2,
      ),
    ).toBe("2 active · 1 planned · 2 rules");

    expect(formatPortfolioHeaderSubtitle(ruI18n, 0, EMPTY_COUNTS, 1)).toBe(
      "1 правило",
    );
    expect(formatPortfolioHeaderSubtitle(ruI18n, 0, EMPTY_COUNTS, 2)).toBe(
      "2 правила",
    );
    expect(formatPortfolioHeaderSubtitle(ruI18n, 0, EMPTY_COUNTS, 5)).toBe(
      "5 правил",
    );
    expect(
      formatPortfolioHeaderSubtitle(
        ruI18n,
        2,
        { active: 2, planned: 0, matured: 0 },
        3,
      ),
    ).toBe("2 активных · 3 правила");
    expect(
      formatPortfolioHeaderSubtitle(
        ruI18n,
        3,
        { active: 2, planned: 1, matured: 0 },
        5,
      ),
    ).toBe("2 активн. · 1 план. · 5 правил");
  });
});
