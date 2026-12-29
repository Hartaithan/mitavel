import { Button } from "@/ui/button";
import { cn } from "@/utils/styles";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, FC } from "react";

const formSecondaryButtonVariants = cva("min-h-11 rounded-xl lg:min-h-10", {
  variants: {
    variant: {
      secondary:
        "border border-input bg-secondary/55 web:hover:border-subtle-foreground",
    },
  },
  defaultVariants: {
    variant: "secondary",
  },
});

type FormSecondaryButtonVariant = NonNullable<
  VariantProps<typeof formSecondaryButtonVariants>["variant"]
>;

const BUTTON_VARIANTS: Readonly<
  Record<FormSecondaryButtonVariant, ComponentProps<typeof Button>["variant"]>
> = {
  secondary: "secondary",
};

interface FormSecondaryButtonOwnProps {
  readonly variant?: FormSecondaryButtonVariant;
}

type FormSecondaryButtonProps = Omit<ComponentProps<typeof Button>, "variant"> &
  FormSecondaryButtonOwnProps;

export const FormSecondaryButton: FC<FormSecondaryButtonProps> = ({
  variant = "secondary",
  className,
  ...props
}) => (
  <Button
    variant={BUTTON_VARIANTS[variant]}
    className={cn(formSecondaryButtonVariants({ variant }), className)}
    {...props}
  />
);
