import { DEFAULT_LOCALE, LOCALES } from "@/i18n/locales";
import type { Locale } from "@/i18n/types";
import type { CurrencyCode } from "@/models/currency";
import { getCurrencyDefinition } from "@/utils/currency";
import dayjs from "dayjs";
import "dayjs/locale/ru";
import customParseFormat from "dayjs/plugin/customParseFormat";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(customParseFormat);

export type CalendarDatePreset = "medium" | "monthYear" | "numeric";

export interface FormatCurrencyOptions {
  readonly currencyDisplay?: "symbol" | "narrowSymbol" | "code" | "name";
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
  readonly parts: readonly Intl.NumberFormatPart[];
}

export interface FormatNumberOptions {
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
}

const numberFormatCache = new Map<string, Intl.NumberFormat>();

const getNumberFormat = (
  localeTag: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat => {
  const sortedEntries = Object.entries(options)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  const cacheKey = `${localeTag}|${JSON.stringify(sortedEntries)}`;

  const cached = numberFormatCache.get(cacheKey);
  if (cached) return cached;

  const formatter = new Intl.NumberFormat(localeTag, options);
  numberFormatCache.set(cacheKey, formatter);
  return formatter;
};

const normalizeFormattedZero = (
  value: number,
  maximumFractionDigits: number,
  scale = 1,
): number => {
  if (!Number.isFinite(value)) return value;
  if (Object.is(value, -0) || value === 0) return 0;

  const threshold = 0.5 * Math.pow(10, -maximumFractionDigits);
  if (Math.abs(value * scale) < threshold) return 0;

  return value;
};

const resolveCurrencyFormatter = (
  currency: CurrencyCode,
  locale: Locale,
  options?: FormatCurrencyOptions,
): { readonly formatter: Intl.NumberFormat; readonly maxDigits: number } => {
  const { minorUnitDigits } = getCurrencyDefinition(currency);
  const maxDigits = options?.maximumFractionDigits ?? minorUnitDigits;
  const minDigits = Math.min(
    options?.minimumFractionDigits ?? minorUnitDigits,
    maxDigits,
  );
  const localeTag = LOCALES[locale].tag;

  const formatter = getNumberFormat(localeTag, {
    style: "currency",
    currency,
    currencyDisplay: options?.currencyDisplay ?? "narrowSymbol",
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
    signDisplay: options?.signed ? "exceptZero" : "auto",
  });

  return { formatter, maxDigits };
};

export const formatCurrency = (
  amount: number,
  currency: CurrencyCode,
  locale: Locale = DEFAULT_LOCALE,
  options?: FormatCurrencyOptions,
): string => {
  const { formatter, maxDigits } = resolveCurrencyFormatter(
    currency,
    locale,
    options,
  );
  const normalized = normalizeFormattedZero(amount, maxDigits);
  return formatter.format(normalized);
};

export const formatCurrencyParts = (
  amount: number,
  currency: CurrencyCode,
  locale: Locale = DEFAULT_LOCALE,
  options?: FormatCurrencyOptions,
): FormattedCurrencyParts => {
  const { formatter, maxDigits } = resolveCurrencyFormatter(
    currency,
    locale,
    options,
  );
  const normalized = normalizeFormattedZero(amount, maxDigits);
  const parts = formatter.formatToParts(normalized);

  let signPart = "";
  let currencyPart = "";
  const integerChunks: string[] = [];
  const decimalChunks: string[] = [];

  for (const part of parts) {
    if (part.type === "plusSign" || part.type === "minusSign") {
      signPart += part.value;
    } else if (part.type === "currency") {
      currencyPart += part.value;
    } else if (part.type === "integer" || part.type === "group") {
      integerChunks.push(part.value);
    } else if (part.type === "decimal" || part.type === "fraction") {
      decimalChunks.push(part.value);
    }
  }

  return {
    formatted: parts.map((part) => part.value).join(""),
    signPart,
    currencyPart,
    integerPart: integerChunks.join(""),
    decimalPart: decimalChunks.join(""),
    parts,
  };
};

export const formatNumber = (
  value: number,
  locale: Locale = DEFAULT_LOCALE,
  options?: FormatNumberOptions,
): string => {
  const maxDigits = options?.maximumFractionDigits ?? 2;
  const minDigits = Math.min(options?.minimumFractionDigits ?? 0, maxDigits);
  const localeTag = LOCALES[locale].tag;

  const formatter = getNumberFormat(localeTag, {
    style: "decimal",
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
    signDisplay: options?.signed ? "exceptZero" : "auto",
    useGrouping: options?.useGrouping,
  });

  return formatter.format(normalizeFormattedZero(value, maxDigits));
};

export const formatPercent = (
  ratio: number,
  locale: Locale = DEFAULT_LOCALE,
  options?: FormatPercentOptions,
): string => {
  const maxDigits = options?.maximumFractionDigits ?? 2;
  const minDigits = Math.min(options?.minimumFractionDigits ?? 0, maxDigits);
  const localeTag = LOCALES[locale].tag;

  const formatter = getNumberFormat(localeTag, {
    style: "percent",
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
    signDisplay: options?.signed ? "exceptZero" : "auto",
  });

  // ratio is multiplied by 100 by Intl percent formatting
  return formatter.format(normalizeFormattedZero(ratio, maxDigits, 100));
};

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const CALENDAR_DATE_FORMATS: Readonly<
  Record<Locale, Readonly<Record<CalendarDatePreset, string>>>
> = {
  en: {
    medium: "MMM D, YYYY",
    monthYear: "MMM YYYY",
    numeric: "MM/DD/YYYY",
  },
  ru: {
    medium: "D MMM YYYY",
    monthYear: "MMM YYYY",
    numeric: "DD.MM.YYYY",
  },
};

export const formatCalendarDate = (
  isoDate: string,
  locale: Locale = DEFAULT_LOCALE,
  preset: CalendarDatePreset = "medium",
): string => {
  if (!CALENDAR_DATE_PATTERN.test(isoDate)) {
    throw new RangeError(
      `Invalid ISO calendar date "${isoDate}". Expected YYYY-MM-DD.`,
    );
  }

  const parsed = dayjs.utc(isoDate, "YYYY-MM-DD", true);
  if (!parsed.isValid() || parsed.format("YYYY-MM-DD") !== isoDate) {
    throw new RangeError(`Non-existent ISO calendar date "${isoDate}".`);
  }

  const dayjsLocale = LOCALES[locale].dayjsLocale;
  const formatTemplate = CALENDAR_DATE_FORMATS[locale][preset];
  return parsed.locale(dayjsLocale).format(formatTemplate);
};

export const createFormatters = (
  locale: Locale = DEFAULT_LOCALE,
): LocaleFormatters => ({
  formatCurrency: (amount, currency, options) =>
    formatCurrency(amount, currency, locale, options),
  formatCurrencyParts: (amount, currency, options) =>
    formatCurrencyParts(amount, currency, locale, options),
  formatNumber: (value, options) => formatNumber(value, locale, options),
  formatPercent: (ratio, options) => formatPercent(ratio, locale, options),
  formatCalendarDate: (isoDate, preset) =>
    formatCalendarDate(isoDate, locale, preset),
});
