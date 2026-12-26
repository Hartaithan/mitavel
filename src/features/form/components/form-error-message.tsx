import type { FormError } from "@/features/form/models/form";
import { createFormErrorFormatter } from "@/features/form/utils/form-error";
import { useLocalized } from "@/i18n/hooks";
import type { FC } from "react";

interface ResolvedFormErrorMessageProps {
  readonly error: FormError;
}

// isolate useLocalized so fields without an error do not subscribe to locale changes
const ResolvedFormErrorMessage: FC<ResolvedFormErrorMessageProps> = ({
  error,
}) => {
  const formatError = useLocalized(createFormErrorFormatter);
  return formatError(error);
};

interface FormErrorMessageProps {
  readonly error?: FormError;
}

export const FormErrorMessage: FC<FormErrorMessageProps> = ({ error }) => {
  if (error === undefined) return null;
  return <ResolvedFormErrorMessage error={error} />;
};
