import type { FormError } from "@/features/form/models/form";
import {
  formatFormError,
  getFormErrorKey,
} from "@/features/form/utils/form-error";
import { getI18n } from "@/i18n/i18n";

describe("formatFormError", () => {
  it("translates parameterless form errors in en and ru locales", () => {
    const enI18n = getI18n("en");
    const ruI18n = getI18n("ru");

    const error: FormError = { key: "portfolio.validation.balanceRequired" };
    expect(formatFormError(enI18n, error)).toBe(
      enI18n.t("portfolio.validation.balanceRequired"),
    );
    expect(formatFormError(ruI18n, error)).toBe(
      ruI18n.t("portfolio.validation.balanceRequired"),
    );
  });

  it("formats ISO calendar date params using the active locale formatter", () => {
    const enI18n = getI18n("en");
    const ruI18n = getI18n("ru");

    const error: FormError = {
      key: "portfolio.validation.anchorAfterCalculationDate",
      params: { date: "2026-03-15" },
    };

    expect(formatFormError(enI18n, error)).toBe(
      enI18n.t("portfolio.validation.anchorAfterCalculationDate", {
        date: enI18n.formatters.formatCalendarDate("2026-03-15"),
      }),
    );
    expect(formatFormError(ruI18n, error)).toBe(
      ruI18n.t("portfolio.validation.anchorAfterCalculationDate", {
        date: ruI18n.formatters.formatCalendarDate("2026-03-15"),
      }),
    );
  });

  it("formats *Date params and preserves non-ISO date strings unchanged", () => {
    const enI18n = getI18n("en");

    const validRangeError: FormError = {
      key: "cashFlows.row.scheduleRecurringRange",
      params: {
        cadence: "Monthly",
        startDate: "2026-01-15",
        endDate: "not-a-date",
      },
    };

    expect(formatFormError(enI18n, validRangeError)).toBe(
      enI18n.t("cashFlows.row.scheduleRecurringRange", {
        cadence: "Monthly",
        startDate: enI18n.formatters.formatCalendarDate("2026-01-15"),
        endDate: "not-a-date",
      }),
    );
  });

  it("preserves non-date string params unchanged even if they resemble dates", () => {
    const enI18n = getI18n("en");

    const error: FormError = {
      key: "portfolio.validation.dependentGeneric",
      params: { dependents: "2026-03-15" },
    };

    expect(formatFormError(enI18n, error)).toBe(
      enI18n.t("portfolio.validation.dependentGeneric", {
        dependents: "2026-03-15",
      }),
    );
  });
});

describe("getFormErrorKey", () => {
  it("returns the translation key when the error has no params", () => {
    const error: FormError = { key: "portfolio.validation.balanceRequired" };
    expect(getFormErrorKey(error)).toBe("portfolio.validation.balanceRequired");
  });

  it("serializes multiple params in deterministic ASCII key order", () => {
    const firstOrder: FormError = {
      key: "cashFlows.row.scheduleRecurringRange",
      params: {
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        cadence: "Monthly",
      },
    };
    const secondOrder: FormError = {
      key: "cashFlows.row.scheduleRecurringRange",
      params: {
        endDate: "2026-12-31",
        cadence: "Monthly",
        startDate: "2026-01-01",
      },
    };

    const expected =
      "cashFlows.row.scheduleRecurringRange:cadence=Monthly&endDate=2026-12-31&startDate=2026-01-01";
    expect(getFormErrorKey(firstOrder)).toBe(expected);
    expect(getFormErrorKey(secondOrder)).toBe(expected);
  });
});
