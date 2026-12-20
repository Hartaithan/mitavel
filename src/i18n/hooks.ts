import { createFormatters, type LocaleFormatters } from "@/i18n/format";
import { LOCALES } from "@/i18n/locales";
import { createTranslator } from "@/i18n/translator";
import type { Locale, LocaleDefinition, Translator } from "@/i18n/types";
import { useSettingsStore } from "@/store/settings";

const translatorCache = new Map<Locale, Translator>();
const formattersCache = new Map<Locale, LocaleFormatters>();

const getCachedTranslator = (locale: Locale): Translator => {
  const cached = translatorCache.get(locale);
  if (cached) return cached;

  const translator = createTranslator(locale);
  translatorCache.set(locale, translator);
  return translator;
};

const getCachedFormatters = (locale: Locale): LocaleFormatters => {
  const cached = formattersCache.get(locale);
  if (cached) return cached;

  const formatters = createFormatters(locale);
  formattersCache.set(locale, formatters);
  return formatters;
};

export const useLocale = (): Locale =>
  useSettingsStore((state) => state.locale);

export const useLocaleDefinition = (): LocaleDefinition => {
  const locale = useLocale();
  return LOCALES[locale];
};

export const useSetLocale = (): ((locale: Locale) => void) =>
  useSettingsStore((state) => state.setLocale);

export const useT = (): Translator => {
  const locale = useLocale();
  return getCachedTranslator(locale);
};

export const useFormatters = (): LocaleFormatters => {
  const locale = useLocale();
  return getCachedFormatters(locale);
};

export const getT = (): Translator =>
  getCachedTranslator(useSettingsStore.getState().locale);

export const getFormatters = (): LocaleFormatters =>
  getCachedFormatters(useSettingsStore.getState().locale);

export const t: Translator = (key, ...args) => getT()(key, ...args);
