import { DEFAULT_LOCALE, LOCALES } from "@/i18n/locales";
import type {
  CalendarDatePreset,
  FormatCurrencyOptions,
  FormatNumberOptions,
  FormatPercentOptions,
  FormattedCurrencyParts,
  LocaleFormatters,
  NumberNotation,
} from "@/i18n/models/format";
import type { Locale } from "@/i18n/models/locale";
import type { CurrencyCode } from "@/models/currency";
import { compareIds } from "@/utils/collection";
import { getCurrencyDefinition } from "@/utils/currency";
import dayjs from "dayjs";
import "dayjs/locale/ru";
import customParseFormat from "dayjs/plugin/customParseFormat";
import utc from "dayjs/plugin/utc";

dayjs.extend(utc);
dayjs.extend(customParseFormat);

const numberFormatCache = new Map<string, Intl.NumberFormat>();

const getNumberFormat = (
  localeTag: string,
  options: Intl.NumberFormatOptions,
): Intl.NumberFormat => {
  const sortedEntries = Object.entries(options)
    .filter(([, value]) => value !== undefined)
    .sort(([a], [b]) => compareIds(a, b));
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
  notation: NumberNotation = "standard",
): number => {
  if (!Number.isFinite(value)) return value;
  if (Object.is(value, -0) || value === 0) return 0;
  if (notation === "compact") return value;

  const threshold = 0.5 * Math.pow(10, -maximumFractionDigits);
  if (Math.abs(value * scale) < threshold) return 0;

  return value;
};

interface ResolvedCurrencyFormatter {
  readonly formatter: Intl.NumberFormat;
  readonly maxDigits: number;
  readonly notation: NumberNotation;
}

const resolveCurrencyFormatter = (
  currency: CurrencyCode,
  locale: Locale,
  options?: FormatCurrencyOptions,
): ResolvedCurrencyFormatter => {
  const { minorUnitDigits } = getCurrencyDefinition(currency);
  const notation: NumberNotation = options?.notation ?? "standard";
  const maxDigits = options?.maximumFractionDigits ?? minorUnitDigits;
  const defaultMinDigits = notation === "compact" ? 0 : minorUnitDigits;
  const minDigits = Math.min(
    options?.minimumFractionDigits ?? defaultMinDigits,
    maxDigits,
  );
  const localeTag = LOCALES[locale].tag;

  const formatter = getNumberFormat(localeTag, {
    style: "currency",
    currency,
    currencyDisplay: options?.currencyDisplay ?? "narrowSymbol",
    notation: notation === "compact" ? "compact" : undefined,
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
    signDisplay: options?.signed ? "exceptZero" : "auto",
  });

  return { formatter, maxDigits, notation };
};

export const formatCurrency = (
  amount: number,
  currency: CurrencyCode,
  locale: Locale = DEFAULT_LOCALE,
  options?: FormatCurrencyOptions,
): string => {
  const { formatter, maxDigits, notation } = resolveCurrencyFormatter(
    currency,
    locale,
    options,
  );
  const normalized = normalizeFormattedZero(amount, maxDigits, 1, notation);
  return formatter.format(normalized);
};

export const formatCurrencyParts = (
  amount: number,
  currency: CurrencyCode,
  locale: Locale = DEFAULT_LOCALE,
  options?: FormatCurrencyOptions,
): FormattedCurrencyParts => {
  const { formatter, maxDigits, notation } = resolveCurrencyFormatter(
    currency,
    locale,
    options,
  );
  const normalized = normalizeFormattedZero(amount, maxDigits, 1, notation);
  const parts = formatter.formatToParts(normalized);

  let signPart = "";
  let currencyPart = "";
  let compactPart = "";
  const integerChunks: string[] = [];
  const decimalChunks: string[] = [];

  for (const part of parts) {
    if (part.type === "plusSign" || part.type === "minusSign") {
      signPart += part.value;
    } else if (part.type === "currency") {
      currencyPart += part.value;
    } else if (part.type === "compact") {
      compactPart += part.value;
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
    compactPart,
    parts,
  };
};

export const formatNumber = (
  value: number,
  locale: Locale = DEFAULT_LOCALE,
  options?: FormatNumberOptions,
): string => {
  const notation: NumberNotation = options?.notation ?? "standard";
  const maxDigits = options?.maximumFractionDigits ?? 2;
  const minDigits = Math.min(options?.minimumFractionDigits ?? 0, maxDigits);
  const localeTag = LOCALES[locale].tag;

  const formatter = getNumberFormat(localeTag, {
    style: "decimal",
    notation: notation === "compact" ? "compact" : undefined,
    minimumFractionDigits: minDigits,
    maximumFractionDigits: maxDigits,
    signDisplay: options?.signed ? "exceptZero" : "auto",
    useGrouping: options?.useGrouping,
  });

  return formatter.format(
    normalizeFormattedZero(value, maxDigits, 1, notation),
  );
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

const collatorCache = new Map<string, Intl.Collator>();

const getCollator = (localeTag: string): Intl.Collator | undefined => {
  if (typeof Intl === "undefined" || typeof Intl.Collator !== "function") {
    return undefined;
  }

  const cached = collatorCache.get(localeTag);
  if (cached) return cached;

  const collator = new Intl.Collator(localeTag, { sensitivity: "accent" });
  collatorCache.set(localeTag, collator);
  return collator;
};

export const compareLocalizedText = (
  left: string,
  right: string,
  locale: Locale = DEFAULT_LOCALE,
): number => {
  const localeTag = LOCALES[locale].tag;
  const collator = getCollator(localeTag);
  if (collator) return collator.compare(left, right);

  // hermes fallback when Intl.Collator is unavailable
  return left
    .toLocaleLowerCase(localeTag)
    .localeCompare(right.toLocaleLowerCase(localeTag), localeTag);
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
  compareText: (left, right) => compareLocalizedText(left, right, locale),
});
