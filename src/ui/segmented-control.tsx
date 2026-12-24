import type { SingleToggleGroupProps } from "@/ui/single-toggle-group";
import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import { createSingleSelectionHandler } from "@/utils/toggle-selection";
import * as ToggleGroupPrimitive from "@rn-primitives/toggle-group";
import type * as React from "react";

type SegmentedControlProps = SingleToggleGroupProps;

const SegmentedControl = ({
  value,
  onValueChange,
  className,
  children,
  ...props
}: SegmentedControlProps) => {
  const handleValueChange = createSingleSelectionHandler(value, onValueChange);

  return (
    <ToggleGroupPrimitive.Root
      type="single"
      value={value}
      onValueChange={handleValueChange}
      className={cn(
        "flex-row items-center gap-1 rounded-xl border border-border bg-surface-inset p-1",
        className,
      )}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive.Root>
  );
};

type SegmentedControlItemProps = React.ComponentProps<
  typeof ToggleGroupPrimitive.Item
>;

const SegmentedControlItem = ({
  className,
  children,
  disabled,
  ...props
}: SegmentedControlItemProps) => {
  const { value: rootValue } = ToggleGroupPrimitive.useRootContext();
  const isSelected = ToggleGroupPrimitive.utils.getIsSelected(
    rootValue,
    props.value,
  );
  const textClass = isSelected
    ? "font-sans-semibold text-xs text-foreground"
    : "font-sans-medium text-xs text-muted-foreground";
  const itemSurfaceClass = isSelected
    ? "border-border-subtle bg-secondary"
    : "border-transparent bg-transparent";

  return (
    <TextClassContext.Provider value={textClass}>
      <ToggleGroupPrimitive.Item
        disabled={disabled}
        className={cn(
          "min-h-9 flex-1 flex-row items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 web:cursor-pointer web:focus-visible:ring-2 web:focus-visible:ring-ring web:focus-visible:outline-none web:disabled:pointer-events-none web:disabled:cursor-not-allowed",
          itemSurfaceClass,
          disabled && "opacity-50",
          className,
        )}
        {...props}
      >
        {children}
      </ToggleGroupPrimitive.Item>
    </TextClassContext.Provider>
  );
};

export {
  SegmentedControl,
  SegmentedControlItem,
  type SegmentedControlItemProps,
  type SegmentedControlProps,
};
