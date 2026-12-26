import { en } from "@/i18n/locales/en";
import { ru } from "@/i18n/locales/ru";
import type { Locale, LocaleMetadata } from "@/i18n/models/locale";
import type { TranslationDictionary } from "@/i18n/models/translation";

export const LOCALES = {
  en: {
    code: "en",
    tag: "en-US",
    nativeName: "English",
    firstDayOfWeek: 0,
    dayjsLocale: "en",
  },
  ru: {
    code: "ru",
    tag: "ru-RU",
    nativeName: "Русский",
    firstDayOfWeek: 1,
    dayjsLocale: "ru",
  },
} as const satisfies Record<string, LocaleMetadata>;

export const DEFAULT_LOCALE: Locale = "en";

export const SUPPORTED_LOCALES = Object.keys(LOCALES) as readonly Locale[];

export const DICTIONARIES: Readonly<Record<Locale, TranslationDictionary>> = {
  en,
  ru,
};

export const isSupportedLocale = (value: unknown): value is Locale =>
  typeof value === "string" && Object.hasOwn(LOCALES, value);

export const resolveLocale = (input?: string | null): Locale => {
  if (!input) return DEFAULT_LOCALE;

  const normalized = input.trim().toLowerCase().replaceAll("_", "-");
  if (!normalized) return DEFAULT_LOCALE;

  if (isSupportedLocale(normalized)) return normalized;

  const [language] = normalized.split("-");
  if (language && isSupportedLocale(language)) return language;

  return DEFAULT_LOCALE;
};
