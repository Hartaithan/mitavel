import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import { Slot } from "@rn-primitives/slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Platform, View } from "react-native";

const badgeVariants = cva(
  cn(
    "group shrink-0 flex-row items-center justify-center gap-1 overflow-hidden rounded-full border border-border px-2 py-0.5",
    Platform.select({
      web: "w-fit whitespace-nowrap transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3",
    }),
  ),
  {
    variants: {
      variant: {
        default: cn(
          "border-transparent bg-primary",
          Platform.select({ web: "[a&]:hover:bg-primary/90" }),
        ),
        secondary: cn(
          "border-transparent bg-secondary",
          Platform.select({ web: "[a&]:hover:bg-secondary/90" }),
        ),
        destructive: cn(
          "border-transparent bg-destructive",
          Platform.select({ web: "[a&]:hover:bg-destructive/90" }),
        ),
        outline: Platform.select({
          web: "[a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
        }),
        primary: cn(
          "border-transparent bg-primary/20",
          Platform.select({ web: "[a&]:hover:bg-primary/30" }),
        ),
        positive: cn(
          "border-transparent bg-positive-muted",
          Platform.select({ web: "[a&]:hover:bg-positive-muted/80" }),
        ),
        negative: cn(
          "border-transparent bg-negative-muted",
          Platform.select({ web: "[a&]:hover:bg-negative-muted/80" }),
        ),
        warning: cn(
          "border-transparent bg-warning-muted",
          Platform.select({ web: "[a&]:hover:bg-warning-muted/80" }),
        ),
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

const badgeTextVariants = cva("text-xs font-medium", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      secondary: "text-secondary-foreground",
      destructive: "text-white",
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
