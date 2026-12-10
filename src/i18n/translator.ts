import { DEFAULT_LOCALE, DICTIONARIES, LOCALES } from "@/i18n/locales";
import type {
  Locale,
  PluralForms,
  TranslationKey,
  TranslationValue,
  Translator,
} from "@/i18n/types";

const pluralRulesCache = new Map<string, Intl.PluralRules>();

const getPluralRules = (localeTag: string): Intl.PluralRules => {
  const cached = pluralRulesCache.get(localeTag);
  if (cached) return cached;

  const instance = new Intl.PluralRules(localeTag);
  pluralRulesCache.set(localeTag, instance);
  return instance;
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
  const category = getPluralRules(localeTag).select(count);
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
