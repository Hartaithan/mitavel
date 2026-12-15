import { cn } from "@/utils/styles";
import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { View } from "react-native";

const insetWellVariants = cva(
  "rounded-inset border border-border-subtle bg-surface-inset",
  {
    variants: {
      padding: {
        none: "p-0",
        sm: "p-3",
        md: "p-4",
      },
    },
    defaultVariants: {
      padding: "md",
    },
  },
);

type InsetWellProps = React.ComponentProps<typeof View> &
  VariantProps<typeof insetWellVariants>;

const InsetWell = ({ className, padding, ...props }: InsetWellProps) => (
  <View className={cn(insetWellVariants({ padding }), className)} {...props} />
);

export { InsetWell, insetWellVariants, type InsetWellProps };
