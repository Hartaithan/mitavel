import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import { Slot } from "@rn-primitives/slot";
import { cva, type VariantProps } from "class-variance-authority";
import { View } from "react-native";

const badgeVariants = cva(
  cn(
    "group shrink-0 flex-row items-center justify-center gap-1 overflow-hidden rounded-full border border-border px-2 py-0.5",
    "web:w-fit web:whitespace-nowrap web:transition-colors web:focus-visible:border-ring web:focus-visible:ring-2 web:focus-visible:ring-ring/50 web:aria-invalid:border-negative web:aria-invalid:ring-negative/30 web:motion-reduce:transition-none web:[&>svg]:pointer-events-none web:[&>svg]:size-3",
  ),
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary web:[a&]:hover:bg-primary/90",
        secondary:
          "border-transparent bg-secondary web:[a&]:hover:bg-secondary/90",
        destructive:
          "border-transparent bg-destructive web:[a&]:hover:bg-destructive/90",
        outline:
          "web:[a&]:hover:bg-accent web:[a&]:hover:text-accent-foreground",
        primary:
          "border-transparent bg-primary/20 web:[a&]:hover:bg-primary/30",
        positive:
          "border-transparent bg-positive-muted web:[a&]:hover:bg-positive-muted/80",
        negative:
          "border-transparent bg-negative-muted web:[a&]:hover:bg-negative-muted/80",
        warning:
          "border-warning/35 bg-warning-muted web:[a&]:hover:bg-warning-muted/80",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const badgeTextVariants = cva("font-sans-semibold text-xs", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      secondary: "text-secondary-foreground",
      destructive: "text-destructive-foreground",
      outline: "text-foreground",
      primary: "text-ring",
      positive: "text-positive",
      negative: "text-negative",
      warning: "text-warning",
    },
  },
  defaultVariants: {
    variant: "default",
  },
});

type BadgeProps = React.ComponentProps<typeof View> &
  React.RefAttributes<View> & {
    asChild?: boolean;
  } & VariantProps<typeof badgeVariants>;

function Badge({ className, variant, asChild, ...props }: BadgeProps) {
  const Component = asChild ? Slot : View;
  return (
    <TextClassContext.Provider value={badgeTextVariants({ variant })}>
      <Component
        className={cn(badgeVariants({ variant }), className)}
        {...props}
      />
    </TextClassContext.Provider>
  );
}

export { Badge, badgeTextVariants, badgeVariants };
export type { BadgeProps };
