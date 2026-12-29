import type { SingleToggleGroupProps } from "@/ui/single-toggle-group";
import { cn } from "@/utils/styles";
import type * as ToggleGroupPrimitive from "@rn-primitives/toggle-group";
import { cva } from "class-variance-authority";
import type * as React from "react";

interface FilterChipsProps extends SingleToggleGroupProps {
  // configures the native horizontal ScrollView content container; ignored on web
  readonly contentContainerClassName?: string;
  readonly listClassName?: string;
}

type OmittedToggleItemKeys = "children";

interface FilterChipsItemProps extends Omit<
  React.ComponentProps<typeof ToggleGroupPrimitive.Item>,
  OmittedToggleItemKeys
> {
  readonly children?: React.ReactNode;
}

const filterChipsListClass = cn("flex-row items-center gap-2");

const filterChipItemVariants = cva("min-h-11 justify-center rounded-full", {
  variants: {
    disabled: {
      true: "opacity-50",
      false: "",
    },
  },
  defaultVariants: {
    disabled: false,
  },
});

const filterChipPillVariants = cva(
  "min-h-8 flex-row items-center justify-center gap-1.5 rounded-full px-3 py-1",
  {
    variants: {
      selected: {
        true: "bg-chip-active",
        false: "bg-secondary",
      },
    },
    defaultVariants: {
      selected: false,
    },
  },
);

const filterChipTextVariants = cva("font-sans-medium text-xs", {
  variants: {
    selected: {
      true: "text-chip-active-foreground",
      false: "text-muted-foreground",
    },
  },
  defaultVariants: {
    selected: false,
  },
});

export {
  filterChipItemVariants,
  filterChipPillVariants,
  filterChipsListClass,
  filterChipTextVariants,
  type FilterChipsItemProps,
  type FilterChipsProps,
};
