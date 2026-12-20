import { cn } from "@/utils/styles";

const FORM_CONTROL_SURFACE_CLASS = "rounded-xl border-border bg-surface-inset";

const FORM_CONTROL_HEIGHT_CLASS = "h-11 sm:h-10";

export const FORM_LABEL_CLASS =
  "font-sans-semibold text-[11px] text-muted-foreground";

export const FORM_CARD_SURFACE_CLASS = "bg-card";

export const getFormRowClassName = (isMobile: boolean): string =>
  cn("gap-3", !isMobile && "flex-row items-start");

export const getFormColumnClassName = (
  isMobile: boolean,
): string | undefined => (isMobile ? undefined : "min-w-0 flex-1");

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
