import { createFormatters } from "@/i18n/format";
import { LOCALES } from "@/i18n/locales";
import type { I18n } from "@/i18n/models/i18n";
import type { Locale } from "@/i18n/models/locale";
import { createTranslator } from "@/i18n/translator";

const i18nCache = new Map<Locale, I18n>();

export const getI18n = (locale: Locale): I18n => {
  const cached = i18nCache.get(locale);
  if (cached) return cached;

  const bundle: I18n = {
    locale,
    definition: LOCALES[locale],
    t: createTranslator(locale),
    formatters: createFormatters(locale),
  };
  i18nCache.set(locale, bundle);
  return bundle;
};
