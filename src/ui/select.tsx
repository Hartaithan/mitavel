import { BottomSheetSurface } from "@/ui/bottom-sheet-surface";
import { Icon } from "@/ui/icon";
import {
  applySelectDismiss,
  applySelectOption,
  applySelectTriggerPress,
  isSelectOptionSelected,
  resolveSelectDisplayText,
  SELECT_CLOSE_BUTTON_CLASS,
  SELECT_TRIGGER_BASE_CLASS,
  SELECT_TRIGGER_SM_CLASS,
  shouldApplySelectOpenChange,
  type Option,
  type SelectBaseProps,
  type SelectContentBaseProps,
  type SelectItemBaseProps,
  type SelectOpenChangeHandler,
  type SelectOptionItem,
  type SelectOptionResult,
  type SelectTriggerBaseProps,
  type SelectValueBaseProps,
  type SelectValueChangeHandler,
} from "@/ui/select.shared";
import { Text, TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import type * as SelectPrimitive from "@rn-primitives/select";
import { Check, ChevronDown, X } from "lucide-react-native";
import * as React from "react";
import {
  Pressable,
  ScrollView,
  View,
  type GestureResponderEvent,
} from "react-native";

interface SelectContextValue {
  readonly value: Option;
  readonly onValueChange: SelectValueChangeHandler | undefined;
  readonly open: boolean;
  readonly setOpen: SelectOpenChangeHandler;
  readonly disabled: boolean;
  readonly title: string | undefined;
  readonly closeLabel: string | undefined;
  readonly selectOption: (
    option: SelectOptionItem,
    itemDisabled?: boolean,
  ) => SelectOptionResult;
  readonly dismiss: () => void;
}

const SelectContext = React.createContext<SelectContextValue | undefined>(
  undefined,
);

const useSelectContext = (): SelectContextValue => {
  const context = React.useContext(SelectContext);
  if (!context) {
    throw new Error("useSelectContext must be used within a Select");
  }
  return context;
};

interface SelectStateParams extends SelectBaseProps {
  readonly value?: Option;
  // explicit flag preserves controlled mode when a controlled value resets to undefined
  readonly isValueControlled?: boolean;
  readonly defaultValue?: Option;
  readonly onValueChange?: SelectValueChangeHandler;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: SelectOpenChangeHandler;
  readonly disabled?: boolean;
}

const useSelectState = ({
  value: controlledValue,
  isValueControlled: explicitValueControlled,
  defaultValue,
  onValueChange,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  disabled = false,
  title,
  closeLabel,
}: SelectStateParams): SelectContextValue => {
  const [uncontrolledValue, setUncontrolledValue] =
    React.useState<Option>(defaultValue);
  const isValueControlled =
    explicitValueControlled ?? controlledValue !== undefined;
  const currentValue = isValueControlled ? controlledValue : uncontrolledValue;

  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const isOpenControlled = controlledOpen !== undefined;
  const isOpen = isOpenControlled ? controlledOpen : uncontrolledOpen;
  const effectiveOpen = isOpen && !disabled;

  const handleValueChange: SelectValueChangeHandler = (nextValue) => {
    if (!isValueControlled) setUncontrolledValue(nextValue);
    onValueChange?.(nextValue);
  };

  const setOpen: SelectOpenChangeHandler = (nextOpen) => {
    if (!shouldApplySelectOpenChange(nextOpen, disabled)) return;
    if (!isOpenControlled) setUncontrolledOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  const selectOption = (
    option: SelectOptionItem,
    itemDisabled = false,
  ): SelectOptionResult =>
    applySelectOption(option, {
      disabled,
      itemDisabled,
      onValueChange: handleValueChange,
      setOpen,
    });

  const dismiss = () => {
    applySelectDismiss(setOpen);
  };

  return {
    value: currentValue,
    onValueChange: handleValueChange,
    open: effectiveOpen,
    setOpen,
    disabled,
    title,
    closeLabel,
    selectOption,
    dismiss,
  };
};

type SelectProps = React.ComponentProps<typeof View> &
  Omit<SelectStateParams, "isValueControlled"> &
  SelectBaseProps;

const Select = (allProps: SelectProps) => {
  const isValueControlled = "value" in allProps;
  const {
    value,
    defaultValue,
    onValueChange,
    open,
    defaultOpen,
    onOpenChange,
    disabled,
    title,
    closeLabel,
    className,
    ...props
  } = allProps;
  const contextValue = useSelectState({
    value,
    isValueControlled,
    defaultValue,
    onValueChange,
    open,
    defaultOpen,
    onOpenChange,
    disabled,
    title,
    closeLabel,
  });

  return (
    <SelectContext.Provider value={contextValue}>
      <View className={cn("w-full", className)} {...props} />
    </SelectContext.Provider>
  );
};

type SelectGroupProps = React.ComponentProps<typeof View>;

const SelectGroup = ({ role = "group", ...props }: SelectGroupProps) => (
  <View role={role} {...props} />
);

type SelectValueProps = React.ComponentProps<typeof Text> &
  SelectValueBaseProps;

const SelectValue = ({
  placeholder,
  className,
  ...props
}: SelectValueProps) => {
  const { value } = useSelectContext();

  return (
    <Text
      numberOfLines={1}
      className={cn(
        "min-w-0 flex-1 font-sans-medium text-base text-foreground lg:text-sm",
        !value && "text-muted-foreground",
        className,
      )}
      {...props}
    >
      {resolveSelectDisplayText(value, placeholder)}
    </Text>
  );
};

type SelectTriggerProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children"
> &
  SelectTriggerBaseProps;

const SelectTrigger = ({
  ref,
  className,
  children,
  size = "default",
  disabled: propDisabled,
  onPress,
  role = "combobox",
  "aria-expanded": ariaExpanded,
  ...props
}: SelectTriggerProps) => {
  const { open, setOpen, disabled } = useSelectContext();
  const isDisabled = Boolean(disabled || propDisabled);

  const handlePress = (event: GestureResponderEvent) => {
    if (!applySelectTriggerPress({ open, disabled: isDisabled, setOpen })) {
      return;
    }
    onPress?.(event);
  };

  return (
    <Pressable
      ref={ref}
      role={role}
      disabled={isDisabled}
      aria-expanded={ariaExpanded ?? open}
      onPress={handlePress}
      className={cn(
        SELECT_TRIGGER_BASE_CLASS,
        open && "border-ring",
        isDisabled && "opacity-50",
        size === "sm" && SELECT_TRIGGER_SM_CLASS,
        className,
      )}
      {...props}
    >
      {children}
      <Icon
        as={ChevronDown}
        aria-hidden={true}
        className="size-4 shrink-0 text-muted-foreground"
      />
    </Pressable>
  );
};

interface SelectSheetHeaderProps {
  readonly title: string | undefined;
  readonly closeLabel: string | undefined;
  readonly onClosePress: () => void;
}

const SelectSheetHeader = ({
  title,
  closeLabel,
  onClosePress,
}: SelectSheetHeaderProps) => (
  <View className="flex-row items-center justify-between gap-2 border-b border-border-subtle px-5 pt-4 pb-3">
    <View className="min-w-0 flex-1">
      {title !== undefined && (
        <Text
          numberOfLines={2}
          className="font-sans-semibold text-base leading-5 text-foreground"
        >
          {title}
        </Text>
      )}
    </View>
    <Pressable
      role="button"
      aria-label={closeLabel}
      accessibilityLabel={closeLabel}
      onPress={onClosePress}
      className={SELECT_CLOSE_BUTTON_CLASS}
    >
      <Icon
        as={X}
        aria-hidden={true}
        className="size-5 shrink-0 text-foreground-secondary"
      />
    </Pressable>
  </View>
);

type SelectContentProps = Omit<
  React.ComponentProps<typeof BottomSheetSurface>,
  "open" | "onOpenChange" | "layer"
> &
  SelectContentBaseProps;

const SelectContent = ({
  className,
  children,
  portalHost,
  title: propTitle,
  closeLabel: propCloseLabel,
  ...props
}: SelectContentProps) => {
  const contextValue = useSelectContext();
  const {
    open,
    setOpen,
    title: contextTitle,
    closeLabel: contextCloseLabel,
    dismiss,
  } = contextValue;

  return (
    <BottomSheetSurface
      open={open}
      onOpenChange={setOpen}
      layer="select"
      portalHost={portalHost}
      className={cn("max-h-[65%]", className)}
      {...props}
    >
      <SelectSheetHeader
        title={propTitle ?? contextTitle}
        closeLabel={propCloseLabel ?? contextCloseLabel}
        onClosePress={dismiss}
      />
      <ScrollView
        className="min-h-0 w-full shrink"
        contentContainerClassName="gap-1 px-3 py-2"
        showsVerticalScrollIndicator={true}
        keyboardShouldPersistTaps="handled"
      >
        {/* re-provide context across the native portal boundary */}
        <SelectContext.Provider value={contextValue}>
          <TextClassContext.Provider value="text-popover-foreground">
            {children}
          </TextClassContext.Provider>
        </SelectContext.Provider>
      </ScrollView>
    </BottomSheetSurface>
  );
};

type SelectEmptyProps = React.ComponentProps<typeof Text>;

const SelectEmpty = ({ className, ...props }: SelectEmptyProps) => (
  <Text
    className={cn(
      "w-full px-3 py-4 text-center text-sm leading-5 text-muted-foreground",
      className,
    )}
    {...props}
  />
);

type SelectLabelProps = React.ComponentProps<typeof Text>;

const SelectLabel = ({ className, ...props }: SelectLabelProps) => (
  <Text
    className={cn(
      "px-3 pt-3 pb-1.5 font-sans-medium text-xs text-muted-foreground",
      className,
    )}
    {...props}
  />
);

type SelectItemProps = Omit<
  React.ComponentProps<typeof Pressable>,
  "children"
> &
  SelectItemBaseProps;

const SelectItem = ({
  value,
  label,
  disabled: propDisabled,
  onPress,
  className,
  ...props
}: SelectItemProps) => {
  const {
    value: selectedValue,
    disabled: rootDisabled,
    selectOption,
  } = useSelectContext();
  const isDisabled = Boolean(rootDisabled || propDisabled);
  const isSelected = isSelectOptionSelected(selectedValue, value);

  const handlePress = (event: GestureResponderEvent) => {
    const selected = selectOption({ value, label }, isDisabled);
    if (!selected) return;
    onPress?.(event);
  };

  return (
    <Pressable
      role="option"
      aria-selected={isSelected}
      aria-label={label}
      aria-disabled={isDisabled}
      disabled={isDisabled}
      onPress={handlePress}
      className={cn(
        "min-h-12 w-full flex-row items-center justify-between gap-3 rounded-xl px-3 py-2.5 active:bg-accent",
        isSelected && "bg-hero-action",
        isDisabled && "opacity-50",
        className,
      )}
      {...props}
    >
      <Text className="min-w-0 flex-1 text-sm text-foreground">{label}</Text>
      {isSelected && (
        <Icon
          as={Check}
          aria-hidden={true}
          className="size-4 shrink-0 text-primary"
        />
      )}
    </Pressable>
  );
};

interface SelectSeparatorOwnProps {
  readonly decorative?: boolean;
}

type SelectSeparatorProps = React.ComponentProps<typeof View> &
  SelectSeparatorOwnProps;

const SelectSeparator = ({
  className,
  decorative = true,
  ...props
}: SelectSeparatorProps) => (
  <View
    role={decorative ? "presentation" : "separator"}
    className={cn("my-1 h-px bg-border", className)}
    {...props}
  />
);

// no-op on native; web dropdown renders radix scroll buttons
type SelectScrollUpButtonProps = React.ComponentProps<
  typeof SelectPrimitive.ScrollUpButton
>;

const SelectScrollUpButton = (_props: SelectScrollUpButtonProps) => null;

type SelectScrollDownButtonProps = React.ComponentProps<
  typeof SelectPrimitive.ScrollDownButton
>;

const SelectScrollDownButton = (_props: SelectScrollDownButtonProps) => null;

export {
  Select,
  SelectContent,
  SelectEmpty,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
  type Option,
};
