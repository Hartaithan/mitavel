import type { FormError } from "@/features/form/models/form";
import { createFormErrorFormatter } from "@/features/form/utils/form-error";
import { getI18n } from "@/i18n/i18n";

describe("createFormErrorFormatter", () => {
  it("translates parameterless form errors in en and ru locales", () => {
    const enI18n = getI18n("en");
    const ruI18n = getI18n("ru");
    const formatEn = createFormErrorFormatter(enI18n);
    const formatRu = createFormErrorFormatter(ruI18n);

    const error: FormError = { key: "portfolio.validation.balanceRequired" };
    expect(formatEn(error)).toBe(
      enI18n.t("portfolio.validation.balanceRequired"),
    );
    expect(formatRu(error)).toBe(
      ruI18n.t("portfolio.validation.balanceRequired"),
    );
  });

  it("formats ISO calendar date params using the active locale formatter", () => {
    const enI18n = getI18n("en");
    const ruI18n = getI18n("ru");
    const formatEn = createFormErrorFormatter(enI18n);
    const formatRu = createFormErrorFormatter(ruI18n);

    const error: FormError = {
      key: "portfolio.validation.anchorAfterCalculationDate",
      params: { date: "2026-03-15" },
    };

    expect(formatEn(error)).toBe(
      enI18n.t("portfolio.validation.anchorAfterCalculationDate", {
        date: enI18n.formatters.formatCalendarDate("2026-03-15"),
      }),
    );
    expect(formatRu(error)).toBe(
      ruI18n.t("portfolio.validation.anchorAfterCalculationDate", {
        date: ruI18n.formatters.formatCalendarDate("2026-03-15"),
      }),
    );
  });

  it("preserves non-date string params unchanged even if they resemble dates", () => {
    const enI18n = getI18n("en");
    const formatEn = createFormErrorFormatter(enI18n);

    const error: FormError = {
      key: "portfolio.validation.dependentGeneric",
      params: { dependents: "2026-03-15" },
    };

    expect(formatEn(error)).toBe(
      enI18n.t("portfolio.validation.dependentGeneric", {
        dependents: "2026-03-15",
      }),
    );
  });
});
