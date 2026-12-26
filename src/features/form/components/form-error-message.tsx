import type { FormError } from "@/features/form/models/form";
import { formatFormError } from "@/features/form/utils/form-error";
import { useI18n } from "@/i18n/hooks";
import type { FC } from "react";

interface ResolvedFormErrorMessageProps {
  readonly error: FormError;
}

// isolate useI18n so fields without an error do not subscribe to locale changes
const ResolvedFormErrorMessage: FC<ResolvedFormErrorMessageProps> = ({
  error,
}) => {
  const i18n = useI18n();
  return formatFormError(i18n, error);
};

interface FormErrorMessageProps {
  readonly error?: FormError;
}

export const FormErrorMessage: FC<FormErrorMessageProps> = ({ error }) => {
  if (error === undefined) return null;
  return <ResolvedFormErrorMessage error={error} />;
};
