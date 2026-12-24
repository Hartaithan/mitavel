import { FormErrorMessage } from "@/features/form/components/form-error-message";
import type { FormError } from "@/features/form/models/form";
import {
  FORM_LABEL_CLASS,
  getFormControlClassName,
} from "@/features/form/utils/field-styles";
import { useFormatters, useLocaleDefinition, useT } from "@/i18n/hooks";
import {
  CalendarDateField,
  CalendarDateFieldContent,
  CalendarDateFieldTrigger,
  CalendarDateFieldValue,
} from "@/ui/calendar-date-field";
import {
  FormField,
  FormFieldControl,
  FormFieldDescription,
  FormFieldError,
  FormFieldLabel,
} from "@/ui/form-field";
import type { FC } from "react";

interface FormDateFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChange: (date: string) => void;
  readonly minDate?: string;
  readonly maxDate?: string;
  readonly disabled?: boolean;
  readonly description?: string;
  readonly error?: FormError;
  readonly className?: string;
}

export const FormDateField: FC<FormDateFieldProps> = ({
  label,
  value,
  onChange,
  minDate,
  maxDate,
  disabled = false,
  description,
  error,
  className,
}) => {
  const t = useT();
  const { formatCalendarDate } = useFormatters();
  const { dayjsLocale, firstDayOfWeek } = useLocaleDefinition();
  const hasError = error !== undefined;
  return (
    <FormField invalid={hasError} className={className}>
      <FormFieldLabel className={FORM_LABEL_CLASS}>{label}</FormFieldLabel>
      <CalendarDateField
        value={value}
        onChange={onChange}
        minDate={minDate}
        maxDate={maxDate}
        disabled={disabled}
        title={label}
        todayLabel={t("common.today")}
        closeLabel={t("common.close")}
      >
        <FormFieldControl>
          <CalendarDateFieldTrigger
            className={getFormControlClassName(hasError, "md:min-h-0")}
          >
            <CalendarDateFieldValue
              formatDate={(iso) => formatCalendarDate(iso)}
              placeholder={t("datePicker.pickDate")}
              className="tabular-nums"
            />
          </CalendarDateFieldTrigger>
        </FormFieldControl>
        <CalendarDateFieldContent
          locale={dayjsLocale}
          firstDayOfWeek={firstDayOfWeek}
        />
      </CalendarDateField>
      {description !== undefined && (
        <FormFieldDescription>{description}</FormFieldDescription>
      )}
      {hasError && (
        <FormFieldError>
          <FormErrorMessage error={error} />
        </FormFieldError>
      )}
    </FormField>
  );
};
