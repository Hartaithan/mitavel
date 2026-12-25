import { Icon } from "@/ui/icon";
import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import * as TogglePrimitive from "@rn-primitives/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";

const toggleVariants = cva(
  cn(
    "group flex flex-row items-center justify-center gap-2 rounded-md active:bg-muted",
    "web:inline-flex web:cursor-default web:whitespace-nowrap web:transition-[color,box-shadow] web:outline-none web:hover:bg-muted web:hover:text-muted-foreground web:focus-visible:border-ring web:focus-visible:ring-[3px] web:focus-visible:ring-ring/50 web:disabled:pointer-events-none web:aria-invalid:border-destructive web:aria-invalid:ring-destructive/20 web:dark:aria-invalid:ring-destructive/40 web:[&_svg]:pointer-events-none",
  ),
  {
    variants: {
      variant: {
        default: "bg-transparent",
        outline:
          "border border-input bg-transparent shadow-sm shadow-black/5 active:bg-accent web:hover:bg-accent web:hover:text-accent-foreground",
      },
      size: {
        default: "h-10 min-w-10 px-2.5 sm:h-9 sm:min-w-9 sm:px-2",
        sm: "h-9 min-w-9 px-2 sm:h-8 sm:min-w-8 sm:px-1.5",
        lg: "h-11 min-w-11 px-3 sm:h-10 sm:min-w-10 sm:px-2.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Toggle({
  className,
  variant,
  size,
  ...props
}: React.ComponentProps<typeof TogglePrimitive.Root> &
  VariantProps<typeof toggleVariants>) {
  return (
    <TextClassContext.Provider
      value={cn(
        "text-sm font-medium text-foreground",
        props.pressed
          ? "text-accent-foreground"
          : "web:group-hover:text-muted-foreground",
        className,
      )}
    >
      <TogglePrimitive.Root
        className={cn(
          toggleVariants({ variant, size }),
          props.disabled && "opacity-50",
          props.pressed && "bg-accent",
          className,
        )}
        {...props}
      />
    </TextClassContext.Provider>
  );
}

function ToggleIcon({
  className,
  ...props
}: React.ComponentProps<typeof Icon>) {
  const textClass = React.useContext(TextClassContext);
  return (
    <Icon className={cn("size-4 shrink-0", textClass, className)} {...props} />
  );
}

export { Toggle, ToggleIcon, toggleVariants };
