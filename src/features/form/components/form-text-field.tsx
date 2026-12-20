import { FormErrorMessage } from "@/features/form/components/form-error-message";
import type { FormError } from "@/features/form/models/form";
import { getFormControlClassName } from "@/features/form/utils/field-styles";
import {
  FormField,
  FormFieldControl,
  FormFieldDescription,
  FormFieldError,
  FormFieldLabel,
} from "@/ui/form-field";
import { Input } from "@/ui/input";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import type { TextInputProps } from "react-native";

interface FormTextFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly placeholder?: string;
  readonly error?: FormError;
  readonly description?: string;
  readonly disabled?: boolean;
  readonly numeric?: boolean;
  readonly keyboardType?: TextInputProps["keyboardType"];
  readonly inputMode?: TextInputProps["inputMode"];
  readonly maxLength?: number;
  readonly autoCapitalize?: TextInputProps["autoCapitalize"];
  readonly autoCorrect?: boolean;
  readonly returnKeyType?: TextInputProps["returnKeyType"];
  readonly onSubmitEditing?: TextInputProps["onSubmitEditing"];
  readonly inputClassName?: string;
  readonly className?: string;
}

export const FormTextField: FC<FormTextFieldProps> = ({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  description,
  disabled = false,
  numeric = false,
  keyboardType,
  inputMode,
  maxLength,
  autoCapitalize,
  autoCorrect,
  returnKeyType,
  onSubmitEditing,
  inputClassName,
  className,
}) => {
  const hasError = error !== undefined;
  return (
    <FormField invalid={hasError} className={className}>
      <FormFieldLabel className="text-xs text-muted-foreground">
        {label}
      </FormFieldLabel>
      <FormFieldControl>
        <Input
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          editable={!disabled}
          keyboardType={keyboardType}
          inputMode={inputMode}
          maxLength={maxLength}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          className={getFormControlClassName(
            hasError,
            cn(numeric && "tabular-nums", inputClassName),
          )}
        />
      </FormFieldControl>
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
