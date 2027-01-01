import { getI18n } from "@/i18n/i18n";
import type { LocaleFormatters } from "@/i18n/models/format";
import type { I18n } from "@/i18n/models/i18n";
import type { Locale, LocaleDefinition } from "@/i18n/models/locale";
import type { Translator } from "@/i18n/models/translation";
import { useSettingsStore } from "@/store/settings";

import "@/i18n/polyfill";

export const useLocale = (): Locale =>
  useSettingsStore((state) => state.locale);

export const useLocaleDefinition = (): LocaleDefinition => useI18n().definition;

export const useSetLocale = (): ((locale: Locale) => void) =>
  useSettingsStore((state) => state.setLocale);

export const useI18n = (): I18n => getI18n(useLocale());

export const useT = (): Translator => useI18n().t;

export const useFormatters = (): LocaleFormatters => useI18n().formatters;
