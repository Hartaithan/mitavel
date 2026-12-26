import type { LocaleFormatters } from "@/i18n/models/format";
import type { Locale, LocaleDefinition } from "@/i18n/models/locale";
import type { Translator } from "@/i18n/models/translation";

export interface I18n {
  readonly locale: Locale;
  readonly definition: LocaleDefinition;
  readonly t: Translator;
  readonly formatters: LocaleFormatters;
}
