import { cn } from "@/utils/styles";
import { cva } from "class-variance-authority";

const formControlVariants = cva(
  "min-h-11 rounded-xl border border-input bg-secondary/55 px-3 font-sans-medium text-base text-foreground shadow-none lg:min-h-10 lg:text-sm web:transition-colors web:hover:border-subtle-foreground web:focus-visible:border-ring web:focus-visible:ring-2 web:focus-visible:ring-ring/40 web:motion-reduce:transition-none",
  {
    variants: {
      invalid: {
        true: "border-negative web:hover:border-negative web:focus-visible:border-negative web:focus-visible:ring-negative/30",
        false: "",
      },
    },
    defaultVariants: {
      invalid: false,
    },
  },
);

export const FORM_LABEL_CLASS =
  "font-sans-medium text-[13px] leading-4.5 text-foreground-secondary";

export const FORM_CARD_SURFACE_CLASS = "bg-card";

export const FORM_ROW_CLASS = "gap-3 md:flex-row md:items-start";

export const FORM_COLUMN_CLASS = "md:min-w-0 md:flex-1";

export const FORM_SWITCH_ROW_CLASS =
  "min-h-11 flex-row items-center justify-between gap-3 rounded-xl border border-input bg-secondary/55 px-3 py-2.5 web:transition-colors web:motion-reduce:transition-none web:hover:border-subtle-foreground lg:min-h-10";

export const FORM_SECONDARY_BUTTON_CLASS =
  "min-h-11 rounded-xl border border-input bg-secondary/55 lg:min-h-10 web:hover:border-subtle-foreground";

export const getFormControlClassName = (
  hasError: boolean,
  className?: string,
): string => cn(formControlVariants({ invalid: hasError }), className);
