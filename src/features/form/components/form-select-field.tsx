import { FormErrorMessage } from "@/features/form/components/form-error-message";
import type { FormError } from "@/features/form/models/form";
import type {
  FormSelectOptionCollection,
  FormSelectOptionItem,
  StaticSelectOptionItem,
} from "@/features/form/models/select";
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

// distinguish static keyed options from pre-labeled options
const isStaticSelectOption = <TValue extends string>(
  item: FormSelectOptionItem<TValue>,
): item is StaticSelectOptionItem<TValue> => "labelKey" in item;

interface FormSelectFieldProps<TValue extends string> {
  readonly label: string;
  readonly value: TValue | "";
  readonly options: FormSelectOptionCollection<TValue>;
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

  const getOptionLabel = (item: FormSelectOptionItem<TValue>): string =>
    isStaticSelectOption(item) ? t(item.labelKey) : item.label;

  // re-resolve trigger label on locale switch while preserving the selected value
  const resolveSelectedOption = (): Option => {
    const selected = options.getSelected(value);
    if (selected === undefined) return undefined;
    return { value: selected.value, label: getOptionLabel(selected) };
  };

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
        value={resolveSelectedOption()}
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
              label={getOptionLabel(item)}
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
