import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import { cva, type VariantProps } from "class-variance-authority";
import { Pressable } from "react-native";

const buttonVariants = cva(
  cn(
    "group shrink-0 flex-row items-center justify-center gap-2 rounded-md shadow-none",
    "web:whitespace-nowrap web:transition-all web:outline-none web:focus-visible:border-ring web:focus-visible:ring-[3px] web:focus-visible:ring-ring/50 web:disabled:pointer-events-none web:aria-invalid:border-destructive web:aria-invalid:ring-destructive/20 web:dark:aria-invalid:ring-destructive/40 web:[&_svg]:pointer-events-none web:[&_svg]:shrink-0 web:[&_svg:not([class*='size-'])]:size-4",
  ),
  {
    variants: {
      variant: {
        default:
          "bg-primary shadow-sm shadow-black/5 active:bg-primary/90 web:hover:bg-primary/90",
        destructive:
          "bg-destructive shadow-sm shadow-black/5 active:bg-destructive/90 dark:bg-destructive/60 web:hover:bg-destructive/90 web:focus-visible:ring-destructive/20 web:dark:focus-visible:ring-destructive/40",
        outline:
          "border border-border bg-background shadow-sm shadow-black/5 active:bg-accent dark:border-input dark:bg-input/30 dark:active:bg-input/50 web:hover:bg-accent web:dark:hover:bg-input/50",
        secondary:
          "bg-secondary shadow-sm shadow-black/5 active:bg-secondary/80 web:hover:bg-secondary/80",
        ghost:
          "active:bg-accent dark:active:bg-accent/50 web:hover:bg-accent web:dark:hover:bg-accent/50",
        link: "",
      },
      size: {
        default: "h-10 px-4 py-2 sm:h-9 web:has-[>svg]:px-3",
        sm: "h-9 gap-1.5 rounded-md px-3 sm:h-8 web:has-[>svg]:px-2.5",
        lg: "h-11 rounded-md px-6 sm:h-10 web:has-[>svg]:px-4",
        icon: "h-10 w-10 sm:h-9 sm:w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

const buttonTextVariants = cva(
  "text-sm font-medium text-foreground web:pointer-events-none web:transition-colors",
  {
    variants: {
      variant: {
        default: "text-primary-foreground",
        destructive: "text-destructive-foreground",
        outline:
          "group-active:text-accent-foreground web:group-hover:text-accent-foreground",
        secondary: "text-secondary-foreground",
        ghost: "group-active:text-accent-foreground",
        link: "text-primary group-active:underline web:underline-offset-4 web:group-hover:underline web:hover:underline",
      },
      size: {
        default: "",
        sm: "",
        lg: "",
        icon: "",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

type ButtonProps = React.ComponentProps<typeof Pressable> &
  React.RefAttributes<typeof Pressable> &
  VariantProps<typeof buttonVariants>;

function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
      <Pressable
        className={cn(
          props.disabled && "opacity-50",
          buttonVariants({ variant, size }),
          className,
        )}
        role="button"
        {...props}
      />
    </TextClassContext.Provider>
  );
}

export { Button, buttonTextVariants, buttonVariants };
export type { ButtonProps };
