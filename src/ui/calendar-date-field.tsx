import { Calendar, type CalendarSingleProps } from "@/ui/calendar";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import {
  resolveCalendarDateSelection,
  toLocalCalendarDate,
  type CalendarDateBounds,
  type CalendarDateBoundValue,
} from "@/utils/calendar-date";
import { cn } from "@/utils/styles";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
} from "lucide-react-native";
import * as React from "react";
import {
  Platform,
  Pressable,
  View,
  type GestureResponderEvent,
} from "react-native";

type CalendarDateFieldValueState = string | null;
type CalendarDateChangeHandler = (date: string) => void;
type CalendarDateOpenChangeHandler = (open: boolean) => void;
type CalendarDateFormatHandler = (isoDate: string) => string;

interface CalendarDateFieldContextValue {
  readonly value: CalendarDateFieldValueState | undefined;
  readonly onChange: CalendarDateChangeHandler | undefined;
  readonly open: boolean;
  readonly setOpen: CalendarDateOpenChangeHandler;
  readonly closeOnSelect: boolean;
  readonly minDate: CalendarDateBoundValue;
  readonly maxDate: CalendarDateBoundValue;
  readonly disabled: boolean;
}

const CalendarDateFieldContext = React.createContext<
  CalendarDateFieldContextValue | undefined
>(undefined);

const useCalendarDateField = (): CalendarDateFieldContextValue => {
  const context = React.useContext(CalendarDateFieldContext);
  if (!context) {
    throw new Error(
      "useCalendarDateField must be used within a CalendarDateField",
    );
  }
  return context;
};

interface CalendarDateFieldOwnProps extends CalendarDateBounds {
  readonly value?: CalendarDateFieldValueState;
  readonly onChange?: CalendarDateChangeHandler;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: CalendarDateOpenChangeHandler;
  readonly closeOnSelect?: boolean;
  readonly disabled?: boolean;
}

type CalendarDateFieldProps = React.ComponentProps<typeof View> &
  CalendarDateFieldOwnProps;

const CalendarDateField = ({
  value,
  onChange,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  closeOnSelect = true,
  minDate,
  maxDate,
  disabled = false,
  className,
  ...props
}: CalendarDateFieldProps) => {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const effectiveOpen = isOpen && !disabled;

  const setOpen: CalendarDateOpenChangeHandler = (nextOpen) => {
    if (!isControlled) setUncontrolledOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  const contextValue: CalendarDateFieldContextValue = {
    value,
    onChange,
    open: effectiveOpen,
    setOpen,
    closeOnSelect,
    minDate,
    maxDate,
    disabled,
  };

  return (
    <CalendarDateFieldContext.Provider value={contextValue}>
      <View className={cn("w-full", className)} {...props} />
    </CalendarDateFieldContext.Provider>
  );
};

type OmittedTriggerKeys = "children";

interface CalendarDateFieldTriggerOwnProps {
  readonly children?: React.ReactNode;
}

type CalendarDateFieldTriggerProps = Omit<
  React.ComponentProps<typeof Pressable>,
  OmittedTriggerKeys
> &
  CalendarDateFieldTriggerOwnProps;

const TRIGGER_WEB_CLASS = Platform.select({
  web: cn(
    "transition-[color,box-shadow] outline-none",
    "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
    "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40",
  ),
});

const TRIGGER_DISABLED_WEB_CLASS = Platform.select({
  web: "pointer-events-none cursor-not-allowed",
});

const CalendarDateFieldTrigger = ({
  className,
  children,
  disabled: propDisabled,
  onPress,
  role = "button",
  "aria-expanded": ariaExpanded,
  ...props
}: CalendarDateFieldTriggerProps) => {
  const { open, setOpen, disabled } = useCalendarDateField();
  const isDisabled = Boolean(disabled || propDisabled);

  const handlePress = (event: GestureResponderEvent) => {
    if (isDisabled) return;
    setOpen(!open);
    onPress?.(event);
  };

  return (
    <Pressable
      role={role}
      disabled={isDisabled}
      aria-expanded={ariaExpanded ?? open}
      onPress={handlePress}
      className={cn(
        "min-h-11 flex-row items-center justify-between gap-2 rounded-md border border-input bg-background px-3 py-2 shadow-sm shadow-black/5 active:bg-accent/50 dark:bg-input/30",
        TRIGGER_WEB_CLASS,
        isDisabled && cn("opacity-50", TRIGGER_DISABLED_WEB_CLASS),
        className,
      )}
      {...props}
    >
      <Icon
        as={CalendarIcon}
        aria-hidden={true}
        className="size-4 shrink-0 text-muted-foreground"
      />
      <View className="min-w-0 flex-1">{children}</View>
      <Icon
        as={open ? ChevronUp : ChevronDown}
        aria-hidden={true}
        className="size-4 shrink-0 text-muted-foreground"
      />
    </Pressable>
  );
};

interface CalendarDateFieldValueOwnProps {
  readonly formatDate?: CalendarDateFormatHandler;
  readonly placeholder?: string;
}

type CalendarDateFieldValueProps = React.ComponentProps<typeof Text> &
  CalendarDateFieldValueOwnProps;

const formatDisplayDate = (
  value: CalendarDateFieldValueState | undefined,
  formatDate?: CalendarDateFormatHandler,
  placeholder?: string,
): string => {
  if (!value) return placeholder ?? "";
  return formatDate ? formatDate(value) : value;
};

const CalendarDateFieldValue = ({
  formatDate,
  placeholder,
  className,
  ...props
}: CalendarDateFieldValueProps) => {
  const { value } = useCalendarDateField();
  const displayValue = formatDisplayDate(value, formatDate, placeholder);

  return (
    <Text
      className={cn(
        "text-sm leading-5 text-foreground",
        !value && "text-muted-foreground",
        className,
      )}
      {...props}
    >
      {displayValue}
    </Text>
  );
};

type OmittedCalendarSingleKeys =
  | "mode"
  | "date"
  | "onChange"
  | "minDate"
  | "maxDate"
  | "locale"
  | "firstDayOfWeek";

type CalendarDateFieldCalendarProps = Omit<
  CalendarSingleProps,
  OmittedCalendarSingleKeys
>;

interface CalendarDateFieldContentOwnProps {
  readonly locale?: string;
  readonly firstDayOfWeek?: number;
  readonly calendarProps?: CalendarDateFieldCalendarProps;
}

type CalendarDateFieldContentProps = React.ComponentProps<typeof View> &
  CalendarDateFieldContentOwnProps;

const CalendarDateFieldContent = ({
  locale,
  firstDayOfWeek,
  calendarProps,
  className,
  ...props
}: CalendarDateFieldContentProps) => {
  const { value, onChange, open, setOpen, closeOnSelect, minDate, maxDate } =
    useCalendarDateField();

  if (!open) return null;

  const handleSelect: CalendarSingleProps["onChange"] = ({ date }) => {
    const normalized = resolveCalendarDateSelection(date, {
      minDate,
      maxDate,
    });
    if (!normalized) return;
    onChange?.(normalized);
    if (closeOnSelect) setOpen(false);
  };

  return (
    <View
      className={cn(
        "mt-2 rounded-inset border border-border-subtle bg-surface-inset p-3",
        className,
      )}
      {...props}
    >
      <Calendar
        mode="single"
        date={toLocalCalendarDate(value)}
        minDate={toLocalCalendarDate(minDate)}
        maxDate={toLocalCalendarDate(maxDate)}
        locale={locale}
        firstDayOfWeek={firstDayOfWeek}
        onChange={handleSelect}
        {...calendarProps}
      />
    </View>
  );
};

export {
  CalendarDateField,
  CalendarDateFieldContent,
  CalendarDateFieldTrigger,
  CalendarDateFieldValue,
  useCalendarDateField,
  type CalendarDateFieldCalendarProps,
  type CalendarDateFieldContentProps,
  type CalendarDateFieldContextValue,
  type CalendarDateFieldProps,
  type CalendarDateFieldTriggerProps,
  type CalendarDateFieldValueProps,
};
