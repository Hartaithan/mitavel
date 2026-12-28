import { FormErrorMessage } from "@/features/form/components/form-error-message";
import type { FormError } from "@/features/form/models/form";
import { FORM_SWITCH_ROW_CLASS } from "@/features/form/utils/field-styles";
import {
  FormField,
  FormFieldControl,
  FormFieldDescription,
  FormFieldError,
  FormFieldLabel,
} from "@/ui/form-field";
import { Switch } from "@/ui/switch";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

interface FormSwitchFieldProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onCheckedChange: (checked: boolean) => void;
  readonly description?: string;
  readonly error?: FormError;
  readonly disabled?: boolean;
  readonly className?: string;
}

export const FormSwitchField: FC<FormSwitchFieldProps> = ({
  label,
  checked,
  onCheckedChange,
  description,
  error,
  disabled = false,
  className,
}) => {
  const hasError = error !== undefined;
  return (
    <FormField invalid={hasError} className={className}>
      <View
        className={cn(
          FORM_SWITCH_ROW_CLASS,
          hasError && "border-negative",
          disabled && "opacity-50",
        )}
      >
        <View className="min-w-0 flex-1 gap-0.5">
          <FormFieldLabel
            disabled={disabled}
            className="font-sans-medium text-[13px] leading-4.5 text-foreground"
          >
            {label}
          </FormFieldLabel>
          {description !== undefined && (
            <FormFieldDescription>{description}</FormFieldDescription>
          )}
        </View>
        <FormFieldControl>
          <Switch
            checked={checked}
            onCheckedChange={onCheckedChange}
            disabled={disabled}
          />
        </FormFieldControl>
      </View>
      {hasError && (
        <FormFieldError>
          <FormErrorMessage error={error} />
        </FormFieldError>
      )}
    </FormField>
  );
};
