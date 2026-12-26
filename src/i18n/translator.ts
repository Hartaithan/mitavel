import { DEFAULT_LOCALE, DICTIONARIES, LOCALES } from "@/i18n/locales";
import type { Locale } from "@/i18n/models/locale";
import type {
  PluralCategory,
  PluralForms,
  TranslationKey,
  TranslationMessage,
  TranslationParamFormatter,
  TranslationParamMap,
  TranslationParamValue,
  TranslationValue,
  Translator,
} from "@/i18n/models/translation";

const pluralRulesCache = new Map<string, Intl.PluralRules>();

const getPluralRules = (localeTag: string): Intl.PluralRules | undefined => {
  if (typeof Intl === "undefined" || typeof Intl.PluralRules !== "function") {
    return undefined;
  }

  const cached = pluralRulesCache.get(localeTag);
  if (cached) return cached;

  const instance = new Intl.PluralRules(localeTag);
  pluralRulesCache.set(localeTag, instance);
  return instance;
};

const selectRussianPluralCategory = (count: number): PluralCategory => {
  if (!Number.isInteger(count)) return "other";
  const abs = Math.abs(count);
  const mod10 = abs % 10;
  const mod100 = abs % 100;
  if (mod10 === 1 && mod100 !== 11) return "one";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "few";
  return "many";
};

// cldr cardinal fallback for runtimes without Intl.PluralRules (e.g. hermes)
const selectFallbackPluralCategory = (
  localeTag: string,
  count: number,
): PluralCategory => {
  const language = localeTag.trim().toLowerCase().split(/[-_]/)[0];
  if (language === "ru") return selectRussianPluralCategory(count);
  return Math.abs(count) === 1 ? "one" : "other";
};

const isPluralForms = (value: unknown): value is PluralForms =>
  typeof value === "object" &&
  value !== null &&
  "other" in value &&
  typeof (value as Record<string, unknown>).other === "string";

const getDictionaryEntry = (
  dictionary: Record<string, unknown>,
  key: string,
): TranslationValue => {
  const segments = key.split(".");
  let current: unknown = dictionary;

  for (const segment of segments) {
    if (
      typeof current !== "object" ||
      current === null ||
      !Object.hasOwn(current, segment)
    ) {
      throw new RangeError(`Missing translation entry for key: ${key}`);
    }
    current = (current as Record<string, unknown>)[segment];
  }

  if (typeof current !== "string" && !isPluralForms(current)) {
    throw new RangeError(`Missing translation entry for key: ${key}`);
  }

  return current;
};

export const selectPluralForm = (
  forms: PluralForms,
  count: number,
  localeTag: string,
): string => {
  const pluralRules = getPluralRules(localeTag);
  const category = pluralRules
    ? pluralRules.select(count)
    : selectFallbackPluralCategory(localeTag, count);
  return forms[category] ?? forms.other;
};

export const interpolate = (
  template: string,
  params?: Readonly<Record<string, string | number>>,
): string => {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (match, name: string) =>
    Object.hasOwn(params, name) ? String(params[name]) : match,
  );
};

export const createTranslator = (
  locale: Locale = DEFAULT_LOCALE,
): Translator => {
  const dictionary = DICTIONARIES[locale] as unknown as Record<string, unknown>;
  const localeTag = LOCALES[locale].tag;
  return <K extends TranslationKey>(key: K, ...args: unknown[]): string => {
    const params = args[0] as
      Readonly<Record<string, string | number>> | undefined;
    const entry = getDictionaryEntry(dictionary, key);
    let template: string;

    if (isPluralForms(entry)) {
      const count = params?.count;
      if (typeof count !== "number" || !Number.isFinite(count)) {
        throw new RangeError(
          `Plural translation key "${key}" requires a finite numeric count.`,
        );
      }
      template = selectPluralForm(entry, count, localeTag);
    } else {
      template = entry;
    }

    return interpolate(template, params);
  };
};

type MutableTranslationParamMap = Record<string, TranslationParamValue>;

const formatMessageParams = (
  params: TranslationParamMap,
  formatParam: TranslationParamFormatter,
): TranslationParamMap => {
  let formatted: MutableTranslationParamMap | undefined;

  for (const [key, value] of Object.entries(params)) {
    const nextValue = formatParam(key, value);
    if (nextValue === value) continue;

    if (!formatted) {
      formatted = { ...params };
    }
    formatted[key] = nextValue;
  }

  return formatted ?? params;
};

type UntypedTranslator = (
  key: TranslationKey,
  params?: TranslationParamMap,
) => string;

export const translateMessage = (
  t: Translator,
  message: TranslationMessage,
  formatParam?: TranslationParamFormatter,
): string => {
  const translate = t as UntypedTranslator;
  if (message.params === undefined || formatParam === undefined) {
    return translate(message.key, message.params);
  }
  return translate(
    message.key,
    formatMessageParams(message.params, formatParam),
  );
};
