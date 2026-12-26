import { getI18n } from "@/i18n/i18n";
import type { LocaleFormatters } from "@/i18n/models/format";
import type { I18n, LocalizedFactory } from "@/i18n/models/i18n";
import type {
  TranslationKey,
  TranslationParams,
  Translator,
} from "@/i18n/models/translation";
import { useSettingsStore } from "@/store/settings";

export const getCurrentI18n = (): I18n =>
  getI18n(useSettingsStore.getState().locale);

export const getLocalized = <T>(factory: LocalizedFactory<T>): T =>
  factory(getCurrentI18n());

export const getT = (): Translator => getCurrentI18n().t;

export const getFormatters = (): LocaleFormatters =>
  getCurrentI18n().formatters;

export const t: Translator = <K extends TranslationKey>(
  key: K,
  ...args: unknown[]
): string =>
  getT()(
    key,
    ...(args as TranslationParams<K> extends undefined
      ? []
      : [params: TranslationParams<K>]),
  );
