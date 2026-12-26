import type { FormError, FormMessageParams } from "@/features/form/models/form";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import type { LocaleFormatters } from "@/i18n/models/format";
import type { TranslationKey, Translator } from "@/i18n/models/translation";

type UntypedTranslator = (
  key: TranslationKey,
  params?: FormMessageParams,
) => string;

const isDateParamKey = (key: string): boolean =>
  key === "date" || key.endsWith("Date");

const formatErrorParams = (
  params: FormMessageParams | undefined,
  formatCalendarDate: LocaleFormatters["formatCalendarDate"],
): FormMessageParams | undefined => {
  if (params === undefined) return undefined;

  let formatted: Record<string, string | number> | undefined;
  for (const [key, value] of Object.entries(params)) {
    if (
      isDateParamKey(key) &&
      typeof value === "string" &&
      isValidCalendarDate(value)
    ) {
      formatted ??= { ...params };
      formatted[key] = formatCalendarDate(value);
    }
  }
  return formatted ?? params;
};

export const formatFormError = (
  error: FormError,
  t: Translator,
  formatCalendarDate: LocaleFormatters["formatCalendarDate"],
): string => {
  const translate = t as UntypedTranslator;
  const params = formatErrorParams(
    error.params as FormMessageParams | undefined,
    formatCalendarDate,
  );
  return translate(error.key, params);
};
