import type { FormError } from "@/features/form/models/form";
import { formatFormError } from "@/features/form/utils/form-error";
import { useFormatters, useT } from "@/i18n/hooks";
import type { FC } from "react";

interface ResolvedFormErrorMessageProps {
  readonly error: FormError;
}

const ResolvedFormErrorMessage: FC<ResolvedFormErrorMessageProps> = ({
  error,
}) => {
  const t = useT();
  const { formatCalendarDate } = useFormatters();
  return formatFormError(error, t, formatCalendarDate);
};

interface FormErrorMessageProps {
  readonly error?: FormError;
}

export const FormErrorMessage: FC<FormErrorMessageProps> = ({ error }) => {
  if (error === undefined) return null;
  return <ResolvedFormErrorMessage error={error} />;
};
