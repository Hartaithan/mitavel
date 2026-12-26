import { getI18n } from "@/i18n/i18n";
import { LOCALES } from "@/i18n/locales";
import type { LocaleFormatters } from "@/i18n/models/format";
import type { I18n, LocalizedFactory } from "@/i18n/models/i18n";
import type { Locale, LocaleDefinition } from "@/i18n/models/locale";
import type { Translator } from "@/i18n/models/translation";
import { useSettingsStore } from "@/store/settings";

export const useLocale = (): Locale =>
  useSettingsStore((state) => state.locale);

export const useLocaleDefinition = (): LocaleDefinition => LOCALES[useLocale()];

export const useSetLocale = (): ((locale: Locale) => void) =>
  useSettingsStore((state) => state.setLocale);

export const useI18n = (): I18n => getI18n(useLocale());

export const useT = (): Translator => useI18n().t;

export const useFormatters = (): LocaleFormatters => useI18n().formatters;

// expects a module-level create* factory
export const useLocalized = <T>(factory: LocalizedFactory<T>): T =>
  factory(useI18n());
