import { FormErrorMessage } from "@/features/form/components/form-error-message";
import type { FormError } from "@/features/form/models/form";
import type {
  FormSelectOptionCollection,
  FormSelectOptionItem,
} from "@/features/form/models/select";
import { FORM_LABEL_CLASS } from "@/features/form/utils/field-styles";
import { useT } from "@/i18n/hooks";
import {
  FormField,
  FormFieldControl,
  FormFieldError,
  FormFieldLabel,
} from "@/ui/form-field";
import { SegmentedControl, SegmentedControlItem } from "@/ui/segmented-control";
import { Text } from "@/ui/text";
import type { FC, ReactNode } from "react";
import { View } from "react-native";

interface FieldHeaderProps {
  readonly label: string;
  readonly headerRight?: ReactNode;
}

const FieldHeader: FC<FieldHeaderProps> = ({ label, headerRight }) => {
  if (headerRight === undefined) {
    return (
      <FormFieldLabel className={FORM_LABEL_CLASS}>{label}</FormFieldLabel>
    );
  }
  return (
    <View className="flex-row items-center justify-between gap-2">
      <FormFieldLabel className={FORM_LABEL_CLASS}>{label}</FormFieldLabel>
      {headerRight}
    </View>
  );
};

interface FormSegmentedFieldProps<TValue extends string> {
  readonly label: string;
  readonly value: TValue;
  readonly options: FormSelectOptionCollection<TValue>;
  readonly onValueChange: (value: TValue) => void;
  readonly headerRight?: ReactNode;
  readonly error?: FormError;
  readonly disabled?: boolean;
  readonly controlClassName?: string;
  readonly itemClassName?: string;
  readonly className?: string;
}

export const FormSegmentedField = <TValue extends string>({
  label,
  value,
  options,
  onValueChange,
  headerRight,
  error,
  disabled = false,
  controlClassName,
  itemClassName,
  className,
}: FormSegmentedFieldProps<TValue>): ReactNode => {
  const t = useT();
  const hasError = error !== undefined;

  const getOptionLabel = (item: FormSelectOptionItem<TValue>): string =>
    item.kind === "key" ? t(item.labelKey) : item.label;

  const handleValueChange = (nextValue: string): void => {
    const matched = options.getSelected(nextValue);
    if (matched !== undefined) onValueChange(matched.value);
  };

  return (
    <FormField invalid={hasError} className={className}>
      <FieldHeader label={label} headerRight={headerRight} />
      <FormFieldControl>
        <SegmentedControl
          value={value}
          onValueChange={handleValueChange}
          disabled={disabled}
          className={controlClassName}
        >
          {options.items.map((item) => (
            <SegmentedControlItem
              key={item.value}
              value={item.value}
              disabled={disabled}
              className={itemClassName}
            >
              <Text>{getOptionLabel(item)}</Text>
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </FormFieldControl>
      {hasError && (
        <FormFieldError>
          <FormErrorMessage error={error} />
        </FormFieldError>
      )}
    </FormField>
  );
};
