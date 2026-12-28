import { Z_INDEX } from "@/constants/z-index";
import { Icon } from "@/ui/icon";
import {
  SELECT_TRIGGER_BASE_CLASS,
  SELECT_TRIGGER_SM_CLASS,
  shouldApplySelectOpenChange,
  type Option,
  type SelectBaseProps,
  type SelectContentBaseProps,
  type SelectItemBaseProps,
  type SelectTriggerBaseProps,
  type SelectValueBaseProps,
} from "@/ui/select.shared";
import { Text, TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import * as SelectPrimitive from "@rn-primitives/select";
import {
  Check,
  ChevronDown,
  ChevronDownIcon,
  ChevronUpIcon,
} from "lucide-react-native";
import * as React from "react";
import { View } from "react-native";

type SelectProps = React.ComponentProps<typeof SelectPrimitive.Root> &
  SelectBaseProps;

const Select = ({
  title: _title,
  closeLabel: _closeLabel,
  disabled = false,
  onOpenChange,
  ...props
}: SelectProps) => {
  const handleOpenChange = (nextOpen: boolean) => {
    if (!shouldApplySelectOpenChange(nextOpen, Boolean(disabled))) return;
    onOpenChange?.(nextOpen);
  };

  return (
    <SelectPrimitive.Root
      disabled={disabled}
      onOpenChange={handleOpenChange}
      {...props}
    />
  );
};

type SelectGroupProps = React.ComponentProps<typeof SelectPrimitive.Group>;

const SelectGroup = (props: SelectGroupProps) => (
  <SelectPrimitive.Group {...props} />
);

type SelectValueProps = React.ComponentProps<typeof SelectPrimitive.Value> &
  SelectValueBaseProps;

const SelectValue = ({ ref, className, ...props }: SelectValueProps) => {
  const { value } = SelectPrimitive.useRootContext();

  return (
    <SelectPrimitive.Value
      ref={ref}
      className={cn(
        "line-clamp-1 flex flex-row items-center gap-2 font-sans-medium text-base text-foreground lg:text-sm",
        !value && "text-muted-foreground",
        className,
      )}
      {...props}
    />
  );
};

type SelectTriggerProps = React.ComponentProps<typeof SelectPrimitive.Trigger> &
  SelectTriggerBaseProps;

const SelectTrigger = ({
  ref,
  className,
  children,
  size = "default",
  disabled: propDisabled,
  ...props
}: SelectTriggerProps) => {
  const { disabled: rootDisabled } = SelectPrimitive.useRootContext();
  const isDisabled = Boolean(rootDisabled || propDisabled);

  return (
    <SelectPrimitive.Trigger
      ref={ref}
      disabled={isDisabled}
      className={cn(
        SELECT_TRIGGER_BASE_CLASS,
        "w-fit cursor-pointer text-base whitespace-nowrap transition-colors outline-none hover:border-subtle-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed aria-invalid:border-negative aria-invalid:ring-negative/30 data-[state=open]:border-ring motion-reduce:transition-none lg:text-sm [&_svg]:pointer-events-none [&_svg]:shrink-0",
        isDisabled && "opacity-50",
        size === "sm" && SELECT_TRIGGER_SM_CLASS,
        className,
      )}
      {...props}
    >
      <>{children}</>
      <Icon
        as={ChevronDown}
        aria-hidden={true}
        className="size-4 text-muted-foreground"
      />
    </SelectPrimitive.Trigger>
  );
};

type SelectContentProps = React.ComponentProps<typeof SelectPrimitive.Content> &
  SelectContentBaseProps;

const SelectContent = ({
  className,
  children,
  position = "popper",
  sideOffset = 6,
  portalHost,
  title: _title,
  closeLabel: _closeLabel,
  ...props
}: SelectContentProps) => (
  <SelectPrimitive.Portal hostName={portalHost}>
    <TextClassContext.Provider value="text-popover-foreground">
      <SelectPrimitive.Content
        className={cn(
          "relative min-w-32 rounded-xl border border-glass-border bg-popover shadow-lg shadow-black/40",
          Z_INDEX.select,
          "animate-in fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 max-h-52 origin-(--radix-select-content-transform-origin) overflow-x-hidden overflow-y-auto motion-reduce:animate-none",
          position === "popper" &&
            "w-(--radix-select-trigger-width) max-w-(--radix-select-trigger-width)",
          className,
        )}
        position={position}
        sideOffset={sideOffset}
        {...props}
      >
        <SelectScrollUpButton />
        <SelectPrimitive.Viewport
          className={cn("p-1", position === "popper" && "w-full")}
        >
          {children}
        </SelectPrimitive.Viewport>
        <SelectScrollDownButton />
      </SelectPrimitive.Content>
    </TextClassContext.Provider>
  </SelectPrimitive.Portal>
);

type SelectEmptyProps = React.ComponentProps<typeof Text>;

const SelectEmpty = ({ className, ...props }: SelectEmptyProps) => (
  <Text
    className={cn(
      "block w-full px-3 py-3 text-center text-sm leading-5 wrap-break-word whitespace-normal text-muted-foreground",
      className,
    )}
    {...props}
  />
);

type SelectLabelProps = React.ComponentProps<typeof SelectPrimitive.Label>;

const SelectLabel = ({ className, ...props }: SelectLabelProps) => (
  <SelectPrimitive.Label
    className={cn(
      "px-2 py-2 text-xs text-muted-foreground sm:py-1.5",
      className,
    )}
    {...props}
  />
);

type SelectItemProps = Omit<
  React.ComponentProps<typeof SelectPrimitive.Item>,
  "children"
> &
  SelectItemBaseProps;

const SelectItem = ({ className, ...props }: SelectItemProps) => (
  <SelectPrimitive.Item
    className={cn(
      "group relative flex w-full cursor-pointer flex-row items-center gap-2 rounded-lg py-2 pr-8 pl-2.5 outline-none focus:bg-accent focus:text-accent-foreground active:bg-accent data-disabled:pointer-events-none data-[state=checked]:bg-hero-action sm:py-1.5 [&_svg]:pointer-events-none *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
      props.disabled && "opacity-50",
      className,
    )}
    {...props}
  >
    <View className="absolute right-2.5 flex size-4 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Icon as={Check} className="size-4 shrink-0 text-primary" />
      </SelectPrimitive.ItemIndicator>
    </View>
    <SelectPrimitive.ItemText className="min-w-0 flex-1 text-sm wrap-break-word whitespace-normal text-foreground select-none group-active:text-accent-foreground" />
  </SelectPrimitive.Item>
);

type SelectSeparatorProps = React.ComponentProps<
  typeof SelectPrimitive.Separator
>;

const SelectSeparator = ({ className, ...props }: SelectSeparatorProps) => (
  <SelectPrimitive.Separator
    className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
    {...props}
  />
);

type SelectScrollUpButtonProps = React.ComponentProps<
  typeof SelectPrimitive.ScrollUpButton
>;

const SelectScrollUpButton = ({
  className,
  ...props
}: SelectScrollUpButtonProps) => (
  <SelectPrimitive.ScrollUpButton
    className={cn(
      "flex cursor-default items-center justify-center py-1",
      className,
    )}
    {...props}
  >
    <Icon as={ChevronUpIcon} className="size-4" />
  </SelectPrimitive.ScrollUpButton>
);

type SelectScrollDownButtonProps = React.ComponentProps<
  typeof SelectPrimitive.ScrollDownButton
>;

const SelectScrollDownButton = ({
  className,
  ...props
}: SelectScrollDownButtonProps) => (
  <SelectPrimitive.ScrollDownButton
    className={cn(
      "flex cursor-default items-center justify-center py-1",
      className,
    )}
    {...props}
  >
    <Icon as={ChevronDownIcon} className="size-4" />
  </SelectPrimitive.ScrollDownButton>
);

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
