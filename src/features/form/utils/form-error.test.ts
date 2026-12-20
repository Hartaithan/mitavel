import type { FormError } from "@/features/form/models/form";
import { formatFormError } from "@/features/form/utils/form-error";
import { createFormatters } from "@/i18n/format";
import { createTranslator } from "@/i18n/translator";

describe("formatFormError", () => {
  it("translates parameterless form errors in en and ru locales", () => {
    const enT = createTranslator("en");
    const ruT = createTranslator("ru");
    const enFmt = createFormatters("en");
    const ruFmt = createFormatters("ru");

    const error: FormError = { key: "portfolio.validation.balanceRequired" };
    expect(formatFormError(error, enT, enFmt.formatCalendarDate)).toBe(
      enT("portfolio.validation.balanceRequired"),
    );
    expect(formatFormError(error, ruT, ruFmt.formatCalendarDate)).toBe(
      ruT("portfolio.validation.balanceRequired"),
    );
  });

  it("formats ISO calendar date params using the active locale formatter", () => {
    const enT = createTranslator("en");
    const ruT = createTranslator("ru");
    const enFmt = createFormatters("en");
    const ruFmt = createFormatters("ru");

    const error: FormError = {
      key: "portfolio.validation.anchorAfterCalculationDate",
      params: { date: "2026-03-15" },
    };

    expect(formatFormError(error, enT, enFmt.formatCalendarDate)).toBe(
      enT("portfolio.validation.anchorAfterCalculationDate", {
        date: enFmt.formatCalendarDate("2026-03-15"),
      }),
    );
    expect(formatFormError(error, ruT, ruFmt.formatCalendarDate)).toBe(
      ruT("portfolio.validation.anchorAfterCalculationDate", {
        date: ruFmt.formatCalendarDate("2026-03-15"),
      }),
    );
  });

  it("preserves non-date string params unchanged even if they resemble dates", () => {
    const enT = createTranslator("en");
    const enFmt = createFormatters("en");

    const error: FormError = {
      key: "portfolio.validation.dependentGeneric",
      params: { dependents: "2026-03-15" },
    };

    expect(formatFormError(error, enT, enFmt.formatCalendarDate)).toBe(
      enT("portfolio.validation.dependentGeneric", {
        dependents: "2026-03-15",
      }),
    );
  });
});
