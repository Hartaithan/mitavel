import { Label } from "@/ui/label";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { Slot } from "@rn-primitives/slot";
import * as React from "react";
import { View } from "react-native";

interface FormFieldContextValue {
  readonly labelId: string;
  readonly descriptionId: string;
  readonly errorId: string;
  readonly invalid: boolean;
}

const FormFieldContext = React.createContext<FormFieldContextValue | undefined>(
  undefined,
);

const useFormField = (): FormFieldContextValue => {
  const context = React.useContext(FormFieldContext);
  if (!context) {
    throw new Error("useFormField must be used within a FormField");
  }
  return context;
};

interface FormFieldOwnProps {
  readonly invalid?: boolean;
}

type FormFieldProps = React.ComponentProps<typeof View> & FormFieldOwnProps;

const FormField = ({
  className,
  invalid = false,
  ...props
}: FormFieldProps) => {
  const baseId = React.useId();
  const contextValue: FormFieldContextValue = {
    labelId: `${baseId}-label`,
    descriptionId: `${baseId}-description`,
    errorId: `${baseId}-error`,
    invalid,
  };

  return (
    <FormFieldContext.Provider value={contextValue}>
      <View className={cn("gap-1.5", className)} {...props} />
    </FormFieldContext.Provider>
  );
};

type FormFieldLabelProps = React.ComponentProps<typeof Label>;

const FormFieldLabel = ({
  className,
  nativeID,
  ...props
}: FormFieldLabelProps) => {
  const { labelId } = useFormField();
  return (
    <Label
      nativeID={nativeID ?? labelId}
      className={cn(
        "font-sans-medium text-[13px] leading-4.5 text-foreground-secondary",
        className,
      )}
      {...props}
    />
  );
};

interface FormFieldControlOwnProps {
  readonly "aria-describedby"?: string;
  readonly "aria-invalid"?: boolean;
}

type FormFieldControlProps = React.ComponentProps<typeof Slot<typeof View>> &
  FormFieldControlOwnProps;

const FormFieldControl = ({
  className,
  "aria-labelledby": ariaLabelledBy,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: FormFieldControlProps) => {
  const { labelId, descriptionId, errorId, invalid } = useFormField();
  const defaultDescribedBy = invalid
    ? `${descriptionId} ${errorId}`
    : descriptionId;

  return (
    <Slot
      aria-labelledby={ariaLabelledBy ?? labelId}
      aria-describedby={ariaDescribedBy ?? defaultDescribedBy}
      aria-invalid={ariaInvalid ?? invalid}
      className={className}
      {...props}
    />
  );
};

type FormFieldDescriptionProps = React.ComponentProps<typeof Text>;

const FormFieldDescription = ({
  className,
  nativeID,
  ...props
}: FormFieldDescriptionProps) => {
  const { descriptionId } = useFormField();
  return (
    <Text
      nativeID={nativeID ?? descriptionId}
      className={cn("text-xs leading-4 text-muted-foreground", className)}
      {...props}
    />
  );
};

type FormFieldErrorProps = React.ComponentProps<typeof Text>;

const FormFieldError = ({
  className,
  nativeID,
  role = "alert",
  children,
  ...props
}: FormFieldErrorProps) => {
  const { errorId } = useFormField();
  if (children == null || children === false || children === "") return null;

  return (
    <Text
      nativeID={nativeID ?? errorId}
      role={role}
      className={cn(
        "font-sans-medium text-xs leading-4 text-negative",
        className,
      )}
      {...props}
    >
      {children}
    </Text>
  );
};

export {
  FormField,
  FormFieldControl,
  FormFieldDescription,
  FormFieldError,
  FormFieldLabel,
  useFormField,
  type FormFieldContextValue,
  type FormFieldControlProps,
  type FormFieldDescriptionProps,
  type FormFieldErrorProps,
  type FormFieldLabelProps,
  type FormFieldProps,
};
