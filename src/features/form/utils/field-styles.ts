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

export const formColumnClass = cn("md:min-w-0 md:flex-1");

export const getFormControlClassName = (
  hasError: boolean,
  className?: string,
): string => cn(formControlVariants({ invalid: hasError }), className);
