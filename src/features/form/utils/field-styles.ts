import { cn } from "@/utils/styles";

const FORM_CONTROL_SURFACE_CLASS = "rounded-xl border-border bg-surface-inset";

const FORM_CONTROL_HEIGHT_CLASS = "h-11 md:h-10";

export const FORM_LABEL_CLASS =
  "font-sans-semibold text-[11px] text-muted-foreground";

export const FORM_CARD_SURFACE_CLASS = "bg-card";

export const FORM_ROW_CLASS = "gap-3 md:flex-row md:items-start";

export const FORM_COLUMN_CLASS = "md:min-w-0 md:flex-1";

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
