import type { CurrencyCode } from "@/models/currency";

export type CalendarDatePreset = "medium" | "monthYear" | "numeric";

export type NumberNotation = "standard" | "compact";

export interface FormatCurrencyOptions {
  readonly currencyDisplay?: "symbol" | "narrowSymbol" | "code" | "name";
  readonly notation?: NumberNotation;
  readonly minimumFractionDigits?: number;
  readonly maximumFractionDigits?: number;
  readonly signed?: boolean;
}

export interface FormattedCurrencyParts {
  readonly formatted: string;
  readonly signPart: string;
  readonly currencyPart: string;
  readonly integerPart: string;
  readonly decimalPart: string;
  readonly compactPart: string;
  readonly parts: readonly Intl.NumberFormatPart[];
}

export interface FormatNumberOptions {
  readonly notation?: NumberNotation;
  readonly minimumFractionDigits?: number;
  readonly maximumFractionDigits?: number;
  readonly signed?: boolean;
  readonly useGrouping?: boolean;
}

export interface FormatPercentOptions {
  readonly minimumFractionDigits?: number;
  readonly maximumFractionDigits?: number;
  readonly signed?: boolean;
}

export interface LocaleFormatters {
  readonly formatCurrency: (
    amount: number,
    currency: CurrencyCode,
    options?: FormatCurrencyOptions,
  ) => string;
  readonly formatCurrencyParts: (
    amount: number,
    currency: CurrencyCode,
    options?: FormatCurrencyOptions,
  ) => FormattedCurrencyParts;
  readonly formatNumber: (
    value: number,
    options?: FormatNumberOptions,
  ) => string;
  readonly formatPercent: (
    ratio: number,
    options?: FormatPercentOptions,
  ) => string;
  readonly formatCalendarDate: (
    isoDate: string,
    preset?: CalendarDatePreset,
  ) => string;
  readonly compareText: (left: string, right: string) => number;
}
