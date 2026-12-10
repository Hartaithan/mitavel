import type { CurrencyCode } from "@/models/currency";

export const en = {
  nav: {
    overview: "Overview",
    portfolio: "Portfolio",
    maturities: "Maturities",
    settings: "Settings",
  },
  common: {
    save: "Save",
    cancel: "Cancel",
    revert: "Revert",
    seeAll: "See all",
    add: "Add",
    delete: "Delete",
    edit: "Edit",
    close: "Close",
  },
  draft: {
    unsavedChanges: "Unsaved draft changes",
    saveBaseline: "Save baseline",
    revert: "Revert",
  },
  datePicker: {
    pickDate: "Pick a date",
  },
  currencies: {
    RUB: "Russian Ruble",
    USD: "US Dollar",
  } satisfies Record<CurrencyCode, string>,
  templates: {
    forecastRange: "Forecast · {{range}}",
    ratePerAnnum: "{{rate}}% p.a.",
    perMonth: "{{amount}} / mo",
    perYear: "{{amount}} / yr",
  },
  modes: {
    afterTax: "After-Tax",
    inflation: "Inflation",
    monthlyExpenses: "Monthly Expenses",
  },
  counts: {
    instruments: {
      one: "{{count}} instrument",
      other: "{{count}} instruments",
    },
    months: {
      one: "{{count}} month",
      other: "{{count}} months",
    },
    days: {
      one: "{{count}} day",
      other: "{{count}} days",
    },
    maturities: {
      one: "{{count}} maturity",
      other: "{{count}} maturities",
    },
  },
} as const;
