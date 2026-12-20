import { cn } from "@/utils/styles";

const FORM_CONTROL_SURFACE_CLASS = "rounded-xl border-border bg-surface-inset";

const FORM_CONTROL_HEIGHT_CLASS = "h-11 sm:h-10";

export const getFormControlClassName = (
  hasError: boolean,
  className?: string,
): string =>
  cn(
    FORM_CONTROL_SURFACE_CLASS,
    FORM_CONTROL_HEIGHT_CLASS,
    hasError && "border-destructive",
    className,
  );

export const getFormSurfaceClassName = (
  hasError: boolean,
  className?: string,
): string =>
  cn(FORM_CONTROL_SURFACE_CLASS, hasError && "border-destructive", className);
