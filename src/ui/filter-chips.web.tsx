import {
  filterChipItemVariants,
  filterChipPillVariants,
  filterChipsListClass,
  filterChipTextVariants,
  type FilterChipsItemProps,
  type FilterChipsProps,
} from "@/ui/filter-chips.shared";
import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import { createSingleSelectionHandler } from "@/utils/toggle-selection";
import * as ToggleGroupPrimitive from "@rn-primitives/toggle-group";
import { View } from "react-native";

const getFilterChipWebPillHoverClass = (
  isSelected: boolean,
  disabled?: boolean,
): string | undefined => {
  if (disabled) return undefined;
  return isSelected
    ? "group-hover:bg-chip-active/90"
    : "group-hover:bg-secondary/80";
};

const FilterChips = ({
  value,
  onValueChange,
  className,
  contentContainerClassName,
  listClassName,
  children,
  ...props
}: FilterChipsProps) => {
  void contentContainerClassName;
  const handleValueChange = createSingleSelectionHandler(value, onValueChange);

  return (
    <ToggleGroupPrimitive.Root
      type="single"
      value={value}
      onValueChange={handleValueChange}
      className={cn(
        filterChipsListClass,
        "flex-wrap",
        className,
        listClassName,
      )}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive.Root>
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
  const textClass = cn(
    filterChipTextVariants({ selected: isSelected }),
    !isSelected && !disabled && "group-hover:text-foreground",
  );

  return (
    <TextClassContext.Provider value={textClass}>
      <ToggleGroupPrimitive.Item
        disabled={disabled}
        className={cn(
          filterChipItemVariants({ disabled: Boolean(disabled) }),
          "group focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:pointer-events-none disabled:cursor-not-allowed",
          !disabled && "cursor-pointer",
          className,
        )}
        {...props}
      >
        <View
          className={cn(
            filterChipPillVariants({ selected: isSelected }),
            "transition-colors motion-reduce:transition-none",
            !disabled &&
              "group-active:scale-[0.975] motion-reduce:group-active:scale-100",
            getFilterChipWebPillHoverClass(isSelected, disabled),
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
