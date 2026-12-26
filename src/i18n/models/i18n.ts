import type { LocaleFormatters } from "@/i18n/models/format";
import type { Locale } from "@/i18n/models/locale";
import type { Translator } from "@/i18n/models/translation";

export interface I18n {
  readonly locale: Locale;
  readonly t: Translator;
  readonly formatters: LocaleFormatters;
}

export type LocalizedFactory<T> = (i18n: I18n) => T;
