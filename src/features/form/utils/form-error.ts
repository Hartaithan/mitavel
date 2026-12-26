import type {
  FormErrorFormatter,
  FormMessageParams,
} from "@/features/form/models/form";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import type { LocaleFormatters } from "@/i18n/models/format";
import type { I18n } from "@/i18n/models/i18n";
import type { TranslationKey } from "@/i18n/models/translation";

type UntypedTranslator = (
  key: TranslationKey,
  params?: FormMessageParams,
) => string;

// date params follow the "date" or "*Date" naming convention across translation dictionaries
const isDateParamKey = (key: string): boolean =>
  key === "date" || key.endsWith("Date");

const formatErrorParams = (
  params: FormMessageParams | undefined,
  formatCalendarDate: LocaleFormatters["formatCalendarDate"],
): FormMessageParams | undefined => {
  if (params === undefined) return undefined;

  // clone lazily so non-date param objects avoid an extra allocation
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

export const createFormErrorFormatter = (i18n: I18n): FormErrorFormatter => {
  // FormError guarantees key/params pairing at construction, while TS cannot correlate union members across formatErrorParams
  const translate = i18n.t as UntypedTranslator;
  const { formatCalendarDate } = i18n.formatters;

  return (error) => {
    const params = formatErrorParams(error.params, formatCalendarDate);
    return translate(error.key, params);
  };
};
