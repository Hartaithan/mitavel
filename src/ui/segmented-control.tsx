import type { SingleToggleGroupProps } from "@/ui/single-toggle-group";
import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import { createSingleSelectionHandler } from "@/utils/toggle-selection";
import * as ToggleGroupPrimitive from "@rn-primitives/toggle-group";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";

const segmentedControlItemVariants = cva(
  "group min-h-9 flex-1 flex-row items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 lg:min-h-8 web:cursor-pointer web:transition-colors web:focus-visible:ring-2 web:focus-visible:ring-ring web:focus-visible:outline-none web:disabled:pointer-events-none web:disabled:cursor-not-allowed web:motion-reduce:transition-none",
  {
    variants: {
      selected: {
        true: "",
        false: "bg-transparent",
      },
      tone: {
        default: "",
        positive: "",
        negative: "",
      },
    },
    compoundVariants: [
      { selected: true, tone: "default", className: "bg-chip-active" },
      { selected: true, tone: "positive", className: "bg-positive" },
      { selected: true, tone: "negative", className: "bg-negative" },
    ],
    defaultVariants: {
      selected: false,
      tone: "default",
    },
  },
);

const segmentedControlItemTextVariants = cva("font-sans-semibold text-xs", {
  variants: {
    selected: {
      true: "",
      false: "text-muted-foreground web:group-hover:text-foreground",
    },
    tone: {
      default: "",
      positive: "",
      negative: "",
    },
  },
  compoundVariants: [
    {
      selected: true,
      tone: "default",
      className: "text-chip-active-foreground",
    },
    {
      selected: true,
      tone: "positive",
      className: "text-primary-foreground",
    },
    {
      selected: true,
      tone: "negative",
      className: "text-primary-foreground",
    },
  ],
  defaultVariants: {
    selected: false,
    tone: "default",
  },
});

type SegmentedControlTone = NonNullable<
  VariantProps<typeof segmentedControlItemVariants>["tone"]
>;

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
        "min-h-11 flex-row items-center gap-1 rounded-xl border border-input bg-secondary/55 p-1 lg:min-h-10 web:transition-colors web:focus-within:border-ring web:hover:border-subtle-foreground web:motion-reduce:transition-none",
        className,
      )}
      {...props}
    >
      {children}
    </ToggleGroupPrimitive.Root>
  );
};

interface SegmentedControlItemOwnProps {
  readonly activeTone?: SegmentedControlTone;
}

type SegmentedControlItemProps = React.ComponentProps<
  typeof ToggleGroupPrimitive.Item
> &
  SegmentedControlItemOwnProps;

const SegmentedControlItem = ({
  className,
  children,
  disabled,
  activeTone = "default",
  ...props
}: SegmentedControlItemProps) => {
  const { value: rootValue } = ToggleGroupPrimitive.useRootContext();
  const isSelected = ToggleGroupPrimitive.utils.getIsSelected(
    rootValue,
    props.value,
  );

  return (
    <TextClassContext.Provider
      value={segmentedControlItemTextVariants({
        selected: isSelected,
        tone: activeTone,
      })}
    >
      <ToggleGroupPrimitive.Item
        disabled={disabled}
        hitSlop={4}
        className={cn(
          segmentedControlItemVariants({
            selected: isSelected,
            tone: activeTone,
          }),
          !disabled &&
            "active:opacity-90 web:active:scale-98 web:motion-reduce:active:scale-100",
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
  type SegmentedControlTone,
};
