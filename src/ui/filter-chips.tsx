import {
  type SingleToggleGroupProps,
  TOGGLE_ITEM_WEB_CLASS,
} from "@/ui/single-toggle-group";
import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import { createSingleSelectionHandler } from "@/utils/toggle-selection";
import * as ToggleGroupPrimitive from "@rn-primitives/toggle-group";
import type * as React from "react";
import { ScrollView, View } from "react-native";

interface FilterChipsProps extends SingleToggleGroupProps {
  readonly contentContainerClassName?: string;
  readonly listClassName?: string;
}

const FilterChips = ({
  value,
  onValueChange,
  className,
  contentContainerClassName,
  listClassName,
  children,
  ...props
}: FilterChipsProps) => {
  const handleValueChange = createSingleSelectionHandler(value, onValueChange);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className={cn("grow-0", className)}
      contentContainerClassName={cn(
        "flex-row items-center",
        contentContainerClassName,
      )}
    >
      <ToggleGroupPrimitive.Root
        type="single"
        value={value}
        onValueChange={handleValueChange}
        className={cn("flex-row items-center gap-2", listClassName)}
        {...props}
      >
        {children}
      </ToggleGroupPrimitive.Root>
    </ScrollView>
  );
};

type OmittedToggleItemKeys = "children";

interface FilterChipsItemProps extends Omit<
  React.ComponentProps<typeof ToggleGroupPrimitive.Item>,
  OmittedToggleItemKeys
> {
  readonly children?: React.ReactNode;
}

const FilterChipsItem = ({
  className,
  children,
  disabled,
  ...props
}: FilterChipsItemProps) => {
  const { value: rootValue } = ToggleGroupPrimitive.useRootContext();
  const isSelected = ToggleGroupPrimitive.utils.getIsSelected(
    rootValue,
    props.value,
  );
  const textClass = isSelected
    ? "font-sans-semibold text-xs text-chip-active-foreground"
    : "font-sans-medium text-xs text-muted-foreground";
  const pillClass = isSelected ? "bg-chip-active" : "bg-secondary";

  return (
    <TextClassContext.Provider value={textClass}>
      <ToggleGroupPrimitive.Item
        disabled={disabled}
        className={cn(
          "min-h-11 justify-center rounded-full",
          disabled && "opacity-50",
          TOGGLE_ITEM_WEB_CLASS,
          className,
        )}
        {...props}
      >
        <View
          className={cn(
            "h-8 flex-row items-center justify-center gap-1.5 rounded-full px-3.5",
            pillClass,
          )}
        >
          {children}
        </View>
      </ToggleGroupPrimitive.Item>
    </TextClassContext.Provider>
  );
};

export {
  FilterChips,
  FilterChipsItem,
  type FilterChipsItemProps,
  type FilterChipsProps,
};
