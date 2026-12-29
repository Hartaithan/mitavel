import type * as SelectPrimitive from "@rn-primitives/select";
import { cva } from "class-variance-authority";
import type { ReactNode } from "react";

type Option = SelectPrimitive.Option;
type SelectOptionItem = NonNullable<Option>;
type SelectOptionResult = SelectOptionItem | null;
type SelectValueChangeHandler = (option: Option) => void;
type SelectOpenChangeHandler = (open: boolean) => void;
type SelectTriggerSize = "default" | "sm";

// title and closeLabel configure the native sheet header and are ignored on web
interface SelectBaseProps {
  readonly title?: string;
  readonly closeLabel?: string;
}

interface SelectTriggerBaseProps {
  readonly children?: ReactNode;
  readonly size?: SelectTriggerSize;
}

interface SelectValueBaseProps {
  readonly placeholder: string;
  readonly className?: string;
}

interface SelectContentBaseProps {
  readonly className?: string;
  readonly portalHost?: string;
  readonly title?: string;
  readonly closeLabel?: string;
}

interface SelectItemBaseProps {
  readonly value: string;
  readonly label: string;
}

interface SelectOptionSelectionOptions {
  readonly disabled?: boolean;
  readonly itemDisabled?: boolean;
  readonly onValueChange?: SelectValueChangeHandler;
  readonly setOpen: SelectOpenChangeHandler;
}

interface SelectTriggerPressOptions {
  readonly open: boolean;
  readonly disabled?: boolean;
  readonly setOpen: SelectOpenChangeHandler;
}

const selectTriggerVariants = cva(
  "flex min-h-11 flex-row items-center justify-between gap-2 rounded-xl border border-input bg-secondary/55 px-3 py-2 active:bg-secondary/80 lg:min-h-10",
  {
    variants: {
      size: {
        default: "",
        sm: "min-h-9 py-1.5",
      },
      disabled: {
        true: "opacity-50",
        false: "",
      },
    },
    defaultVariants: {
      size: "default",
      disabled: false,
    },
  },
);

const resolveSelectDisplayText = (
  value: Option,
  placeholder: string,
): string => (value ? value.label : placeholder);

const isSelectOptionSelected = (
  selected: Option,
  optionValue: string,
): boolean => selected?.value === optionValue;

const applySelectOption = (
  option: SelectOptionItem,
  options: SelectOptionSelectionOptions,
): SelectOptionResult => {
  if (options.disabled || options.itemDisabled) return null;
  options.onValueChange?.(option);
  options.setOpen(false);
  return option;
};

const applySelectDismiss = (setOpen: SelectOpenChangeHandler): void => {
  setOpen(false);
};

const shouldApplySelectOpenChange = (
  nextOpen: boolean,
  disabled: boolean,
): boolean => !(disabled && nextOpen);

const applySelectTriggerPress = (
  options: SelectTriggerPressOptions,
): boolean => {
  if (options.disabled) return false;
  options.setOpen(!options.open);
  return true;
};

export {
  applySelectDismiss,
  applySelectOption,
  applySelectTriggerPress,
  isSelectOptionSelected,
  resolveSelectDisplayText,
  selectTriggerVariants,
  shouldApplySelectOpenChange,
  type Option,
  type SelectBaseProps,
  type SelectContentBaseProps,
  type SelectItemBaseProps,
  type SelectOpenChangeHandler,
  type SelectOptionItem,
  type SelectOptionResult,
  type SelectOptionSelectionOptions,
  type SelectTriggerBaseProps,
  type SelectTriggerPressOptions,
  type SelectTriggerSize,
  type SelectValueBaseProps,
  type SelectValueChangeHandler,
};
