import { FormErrorMessage } from "@/features/form/components/form-error-message";
import type { FormError } from "@/features/form/models/form";
import type { SelectOptionCollection } from "@/features/form/models/select";
import {
  FORM_LABEL_CLASS,
  getFormControlClassName,
} from "@/features/form/utils/field-styles";
import { useT } from "@/i18n/hooks";
import {
  FormField,
  FormFieldControl,
  FormFieldDescription,
  FormFieldError,
  FormFieldLabel,
} from "@/ui/form-field";
import {
  Select,
  SelectContent,
  SelectEmpty,
  SelectItem,
  SelectTrigger,
  SelectValue,
  type Option,
} from "@/ui/select";
import { cn } from "@/utils/styles";
import type { ReactNode } from "react";

interface FormSelectFieldProps<TValue extends string> {
  readonly label: string;
  readonly value: TValue | "";
  readonly options: SelectOptionCollection<TValue>;
  readonly placeholder: string;
  readonly onValueChange: (value: TValue) => void;
  readonly error?: FormError;
  readonly description?: string;
  readonly emptyLabel?: string;
  readonly disabled?: boolean;
  readonly triggerClassName?: string;
  readonly className?: string;
}

export const FormSelectField = <TValue extends string>({
  label,
  value,
  options,
  placeholder,
  onValueChange,
  error,
  description,
  emptyLabel,
  disabled = false,
  triggerClassName,
  className,
}: FormSelectFieldProps<TValue>): ReactNode => {
  const t = useT();
  const hasError = error !== undefined;

  const handleValueChange = (option: Option): void => {
    if (option === undefined) return;
    const matched = options.getSelected(option.value);
    if (matched !== undefined) {
      onValueChange(matched.value);
    }
  };

  return (
    <FormField invalid={hasError} className={className}>
      <FormFieldLabel className={FORM_LABEL_CLASS}>{label}</FormFieldLabel>
      <Select
        value={options.getSelected(value)}
        onValueChange={handleValueChange}
        disabled={disabled}
        title={label}
        closeLabel={t("common.close")}
      >
        <FormFieldControl>
          <SelectTrigger
            className={getFormControlClassName(
              hasError,
              cn("w-full", triggerClassName),
            )}
          >
            <SelectValue placeholder={placeholder} className="flex-1 text-sm" />
          </SelectTrigger>
        </FormFieldControl>
        <SelectContent>
          {options.items.length === 0 && (
            <SelectEmpty>{emptyLabel ?? t("common.noOptions")}</SelectEmpty>
          )}
          {options.items.map((item) => (
            <SelectItem
              key={item.value}
              value={item.value}
              label={item.label}
            />
          ))}
        </SelectContent>
      </Select>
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
