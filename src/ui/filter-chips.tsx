import {
  FILTER_CHIPS_LIST_BASE_CLASS,
  FILTER_CHIPS_PILL_BASE_CLASS,
  type FilterChipsItemProps,
  type FilterChipsProps,
  getFilterChipItemClass,
  getFilterChipPillClass,
  getFilterChipTextClass,
} from "@/ui/filter-chips.shared";
import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import { createSingleSelectionHandler } from "@/utils/toggle-selection";
import * as ToggleGroupPrimitive from "@rn-primitives/toggle-group";
import { ScrollView, View } from "react-native";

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
        className={cn(FILTER_CHIPS_LIST_BASE_CLASS, listClassName)}
        {...props}
      >
        {children}
      </ToggleGroupPrimitive.Root>
    </ScrollView>
  );
};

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

  return (
    <TextClassContext.Provider value={getFilterChipTextClass(isSelected)}>
      <ToggleGroupPrimitive.Item
        disabled={disabled}
        className={cn(
          getFilterChipItemClass(disabled),
          !disabled && "active:opacity-90",
          className,
        )}
        {...props}
      >
        <View
          className={cn(
            FILTER_CHIPS_PILL_BASE_CLASS,
            getFilterChipPillClass(isSelected),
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
