import type { SingleToggleGroupProps } from "@/ui/single-toggle-group";
import { cn } from "@/utils/styles";
import type * as ToggleGroupPrimitive from "@rn-primitives/toggle-group";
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

const FILTER_CHIPS_LIST_BASE_CLASS = "flex-row items-center gap-2";

const FILTER_CHIPS_ITEM_HIT_CLASS = "min-h-11 justify-center rounded-full";

const FILTER_CHIPS_PILL_BASE_CLASS =
  "min-h-8 flex-row items-center justify-center gap-1.5 rounded-full px-3 py-1";

const getFilterChipItemClass = (disabled?: boolean): string =>
  cn(FILTER_CHIPS_ITEM_HIT_CLASS, disabled && "opacity-50");

const getFilterChipTextClass = (isSelected: boolean): string =>
  isSelected
    ? "font-sans-medium text-xs text-chip-active-foreground"
    : "font-sans-medium text-xs text-muted-foreground";

const getFilterChipPillClass = (isSelected: boolean): string =>
  isSelected ? "bg-chip-active" : "bg-secondary";

export {
  FILTER_CHIPS_ITEM_HIT_CLASS,
  FILTER_CHIPS_LIST_BASE_CLASS,
  FILTER_CHIPS_PILL_BASE_CLASS,
  getFilterChipItemClass,
  getFilterChipPillClass,
  getFilterChipTextClass,
  type FilterChipsItemProps,
  type FilterChipsProps,
};
