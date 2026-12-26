import type { FormError } from "@/features/form/models/form";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import type { I18n } from "@/i18n/models/i18n";
import type { TranslationParamValue } from "@/i18n/models/translation";
import { translateMessage } from "@/i18n/translator";
import { compareIds } from "@/utils/collection";

// date params follow the "date" or "*Date" naming convention across translation dictionaries
const isDateParamKey = (key: string): boolean =>
  key === "date" || key.endsWith("Date");

export const formatFormError = (i18n: I18n, error: FormError): string => {
  const formatParam = (
    key: string,
    value: TranslationParamValue,
  ): TranslationParamValue => {
    if (
      isDateParamKey(key) &&
      typeof value === "string" &&
      isValidCalendarDate(value)
    ) {
      return i18n.formatters.formatCalendarDate(value);
    }
    return value;
  };
  return translateMessage(i18n.t, error, formatParam);
};

export const getFormErrorKey = (error: FormError): string => {
  if (error.params === undefined) return error.key;
  const serializedParams = Object.entries(error.params)
    .sort(([a], [b]) => compareIds(a, b))
    .map(([key, value]) => `${key}=${String(value)}`)
    .join("&");
  return `${error.key}:${serializedParams}`;
};
