import type { LOCALES } from "@/i18n/locales";

export interface LocaleMetadata {
  readonly code: string;
  readonly tag: string;
  readonly nativeName: string;
  readonly firstDayOfWeek: 0 | 1;
  readonly dayjsLocale: string;
}

export type Locale = keyof typeof LOCALES;

export interface LocaleDefinition extends LocaleMetadata {
  readonly code: Locale;
}
