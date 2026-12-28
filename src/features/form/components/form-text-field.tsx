import { FormErrorMessage } from "@/features/form/components/form-error-message";
import type { FormError } from "@/features/form/models/form";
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
import { Input } from "@/ui/input";
import { KeyboardAccessory } from "@/ui/keyboard-accessory";
import { cn } from "@/utils/styles";
import { useId, type FC } from "react";
import type { TextInputProps } from "react-native";

interface NumericKeyboardAccessoryProps {
  readonly nativeID: string;
}

const NumericKeyboardAccessory: FC<NumericKeyboardAccessoryProps> = ({
  nativeID,
}) => {
  const t = useT();
  return <KeyboardAccessory nativeID={nativeID} doneLabel={t("common.done")} />;
};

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
  const accessoryId = useId();
  const hasError = error !== undefined;
  const showKeyboardAccessory = numeric && !disabled;
  const inputAccessoryViewID = showKeyboardAccessory ? accessoryId : undefined;
  return (
    <FormField invalid={hasError} className={className}>
      <FormFieldLabel className={FORM_LABEL_CLASS}>{label}</FormFieldLabel>
      <FormFieldControl>
        <Input
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          editable={!disabled}
          keyboardType={keyboardType}
          inputMode={inputMode}
          inputAccessoryViewID={inputAccessoryViewID}
          maxLength={maxLength}
          autoCapitalize={autoCapitalize}
          autoCorrect={autoCorrect}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          className={getFormControlClassName(
            hasError,
            cn(
              "h-auto py-2",
              numeric && "font-figure tracking-[-0.015em] tabular-nums",
              inputClassName,
            ),
          )}
        />
      </FormFieldControl>
      {showKeyboardAccessory && (
        <NumericKeyboardAccessory nativeID={accessoryId} />
      )}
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
