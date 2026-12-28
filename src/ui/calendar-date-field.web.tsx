import { Z_INDEX } from "@/constants/z-index";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { Calendar, type CalendarSingleProps } from "@/ui/calendar";
import {
  CALENDAR_CLOSE_BUTTON_CLASS,
  CALENDAR_TODAY_BUTTON_CLASS,
  CALENDAR_TRIGGER_BASE_CLASS,
  CalendarDateFieldContext,
  formatCalendarDisplayDate,
  POPOVER_CALENDAR_CONTAINER_HEIGHT,
  POPOVER_CALENDAR_WEEKDAYS_HEIGHT,
  SHEET_CALENDAR_CONTAINER_HEIGHT,
  SHEET_CALENDAR_WEEKDAYS_HEIGHT,
  useCalendarDateField,
  useCalendarDateFieldContentModel,
  useCalendarDateFieldState,
  type CalendarDateChangeHandler,
  type CalendarDateFieldCalendarProps,
  type CalendarDateFieldContentProps,
  type CalendarDateFieldContextValue,
  type CalendarDateFieldProps,
  type CalendarDateFieldTriggerProps,
  type CalendarDateFieldValueProps,
  type CalendarDateFieldValueState,
  type CalendarDateFormatHandler,
  type CalendarDateOpenChangeHandler,
} from "@/ui/calendar-date-field.shared";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { toLocalCalendarDate } from "@/utils/calendar-date";
import { cn, mergeClassNames } from "@/utils/styles";
import * as DialogPrimitive from "@rn-primitives/dialog";
import * as PopoverPrimitive from "@rn-primitives/popover";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react-native";
import * as React from "react";
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
} from "react-native";

const TRIGGER_WEB_CLASS =
  "cursor-pointer transition-colors outline-none motion-reduce:transition-none hover:border-subtle-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 aria-[expanded=true]:border-ring aria-invalid:border-negative aria-invalid:ring-negative/30";

const TODAY_WEB_CLASS =
  "cursor-pointer transition-colors outline-none motion-reduce:transition-none hover:bg-accent/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40";

const CLOSE_WEB_CLASS =
  "cursor-pointer transition-colors outline-none motion-reduce:transition-none hover:bg-secondary focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring";

const DISABLED_WEB_CLASS = "pointer-events-none cursor-not-allowed";

const WebPresentationContext = React.createContext<boolean | undefined>(
  undefined,
);

const useWebIsMobile = (): boolean => {
  const isMobile = React.useContext(WebPresentationContext);
  if (isMobile === undefined) {
    throw new Error("useWebIsMobile must be used within a CalendarDateField");
  }
  return isMobile;
};

interface PopoverOpenSyncProps {
  readonly open: boolean;
}

const PopoverOpenSync = ({ open }: PopoverOpenSyncProps) => {
  const { open: popoverOpen, onOpenChange } = PopoverPrimitive.useRootContext();

  React.useEffect(() => {
    if (popoverOpen !== open) {
      onOpenChange(open);
    }
  }, [open, popoverOpen, onOpenChange]);

  return null;
};

const CalendarDateField = ({
  value,
  onChange,
  open,
  defaultOpen,
  onOpenChange,
  closeOnSelect,
  minDate,
  maxDate,
  disabled,
  title,
  todayLabel,
  closeLabel,
  className,
  ...props
}: CalendarDateFieldProps) => {
  const { isMobile } = useViewportLayout();
  const contextValue = useCalendarDateFieldState({
    value,
    onChange,
    open,
    defaultOpen,
    onOpenChange,
    closeOnSelect,
    minDate,
    maxDate,
    disabled,
    title,
    todayLabel,
    closeLabel,
  });

  if (isMobile) {
    return (
      <WebPresentationContext.Provider value={true}>
        <CalendarDateFieldContext.Provider value={contextValue}>
          <View className={cn("w-full", className)} {...props} />
        </CalendarDateFieldContext.Provider>
      </WebPresentationContext.Provider>
    );
  }

  const handlePopoverOpenChange = (nextOpen: boolean) => {
    if (disabled && nextOpen) return;
    if (nextOpen === contextValue.open) return;
    contextValue.setOpen(nextOpen);
  };

  return (
    <WebPresentationContext.Provider value={false}>
      <PopoverPrimitive.Root onOpenChange={handlePopoverOpenChange}>
        <PopoverOpenSync open={contextValue.open} />
        <CalendarDateFieldContext.Provider value={contextValue}>
          <View className={cn("w-full", className)} {...props} />
        </CalendarDateFieldContext.Provider>
      </PopoverPrimitive.Root>
    </WebPresentationContext.Provider>
  );
};

interface CalendarTriggerButtonProps extends CalendarDateFieldTriggerProps {
  readonly open: boolean;
  readonly isDisabled: boolean;
}

const CalendarTriggerButton = ({
  open,
  isDisabled,
  className,
  children,
  role = "button",
  "aria-expanded": ariaExpanded,
  ...props
}: CalendarTriggerButtonProps) => (
  <Pressable
    role={role}
    disabled={isDisabled}
    aria-expanded={ariaExpanded ?? open}
    className={cn(
      CALENDAR_TRIGGER_BASE_CLASS,
      TRIGGER_WEB_CLASS,
      isDisabled && cn("opacity-50", DISABLED_WEB_CLASS),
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

const CalendarDateFieldTrigger = ({
  className,
  children,
  disabled: propDisabled,
  onPress,
  role = "button",
  "aria-expanded": ariaExpanded,
  ...props
}: CalendarDateFieldTriggerProps) => {
  const isMobile = useWebIsMobile();
  const { open, setOpen, disabled } = useCalendarDateField();
  const isDisabled = Boolean(disabled || propDisabled);

  const handlePress = (event: GestureResponderEvent) => {
    if (isDisabled) return;
    if (isMobile) setOpen(!open);
    onPress?.(event);
  };

  if (isMobile) {
    return (
      <CalendarTriggerButton
        open={open}
        isDisabled={isDisabled}
        role={role}
        aria-expanded={ariaExpanded}
        onPress={handlePress}
        className={className}
        {...props}
      >
        {children}
      </CalendarTriggerButton>
    );
  }

  return (
    <PopoverPrimitive.Trigger asChild disabled={isDisabled}>
      <CalendarTriggerButton
        open={open}
        isDisabled={isDisabled}
        role={role}
        aria-expanded={ariaExpanded}
        onPress={handlePress}
        className={className}
        {...props}
      >
        {children}
      </CalendarTriggerButton>
    </PopoverPrimitive.Trigger>
  );
};

const CalendarDateFieldValue = ({
  formatDate,
  placeholder,
  className,
  ...props
}: CalendarDateFieldValueProps) => {
  const { value } = useCalendarDateField();
  const displayValue = formatCalendarDisplayDate(
    value,
    formatDate,
    placeholder,
  );

  return (
    <Text
      className={cn(
        "font-sans-medium text-base leading-5 text-foreground lg:text-sm",
        !value && "text-muted-foreground",
        className,
      )}
      {...props}
    >
      {displayValue}
    </Text>
  );
};

const POPOVER_TODAY_BUTTON_CLASS =
  "h-7 items-center justify-center rounded-md px-2 active:bg-accent/60";

const WEB_CALENDAR_CLASS_NAMES: CalendarSingleProps["classNames"] = {
  button_prev: "cursor-pointer hover:bg-accent",
  button_next: "cursor-pointer hover:bg-accent",
  day: "cursor-pointer hover:bg-accent",
  selected: "cursor-pointer hover:bg-ring",
  range_start: "cursor-pointer hover:bg-ring",
  range_end: "cursor-pointer hover:bg-ring",
  month: "cursor-pointer hover:bg-accent",
  selected_month: "cursor-pointer hover:border-ring hover:bg-ring",
  year: "cursor-pointer hover:bg-accent",
  selected_year: "cursor-pointer hover:border-ring hover:bg-ring",
};

interface CalendarTodayButtonProps {
  readonly label: string;
  readonly disabled: boolean;
  readonly compact?: boolean;
  readonly onPress: () => void;
}

const CalendarTodayButton = ({
  label,
  disabled,
  compact = false,
  onPress,
}: CalendarTodayButtonProps) => (
  <Pressable
    role="button"
    disabled={disabled}
    onPress={onPress}
    className={cn(
      compact ? POPOVER_TODAY_BUTTON_CLASS : CALENDAR_TODAY_BUTTON_CLASS,
      TODAY_WEB_CLASS,
      disabled && cn("opacity-40", DISABLED_WEB_CLASS),
    )}
  >
    <Text
      className={cn(
        "font-sans-medium text-primary",
        compact ? "text-xs" : "text-sm",
      )}
    >
      {label}
    </Text>
  </Pressable>
);

interface WebCalendarGridProps {
  readonly value: CalendarDateFieldValueState | undefined;
  readonly minDate: CalendarDateFieldContextValue["minDate"];
  readonly maxDate: CalendarDateFieldContextValue["maxDate"];
  readonly locale?: string;
  readonly firstDayOfWeek?: number;
  readonly calendarProps?: CalendarDateFieldCalendarProps;
  readonly containerHeight: number;
  readonly weekdaysHeight: number;
  readonly onSelect: CalendarSingleProps["onChange"];
}

const WebCalendarGrid = ({
  value,
  minDate,
  maxDate,
  locale,
  firstDayOfWeek,
  calendarProps,
  containerHeight,
  weekdaysHeight,
  onSelect,
}: WebCalendarGridProps) => (
  <Calendar
    mode="single"
    date={toLocalCalendarDate(value)}
    minDate={toLocalCalendarDate(minDate)}
    maxDate={toLocalCalendarDate(maxDate)}
    locale={locale}
    firstDayOfWeek={firstDayOfWeek}
    containerHeight={containerHeight}
    weekdaysHeight={weekdaysHeight}
    onChange={onSelect}
    {...calendarProps}
    className={cn("mitavel-web-calendar", calendarProps?.className)}
    classNames={mergeClassNames(
      WEB_CALENDAR_CLASS_NAMES,
      calendarProps?.classNames,
    )}
  />
);

interface CalendarWebContentSharedProps extends React.ComponentProps<
  typeof View
> {
  readonly value: CalendarDateFieldValueState | undefined;
  readonly minDate: CalendarDateFieldContextValue["minDate"];
  readonly maxDate: CalendarDateFieldContextValue["maxDate"];
  readonly locale?: string;
  readonly firstDayOfWeek?: number;
  readonly calendarProps?: CalendarDateFieldCalendarProps;
  readonly title: string | undefined;
  readonly todayLabel: string | undefined;
  readonly todayDisabled: boolean;
  readonly portalHost?: string;
  readonly onSelect: CalendarSingleProps["onChange"];
  readonly onTodayPress: () => void;
}

type PopoverContentStyle = React.ComponentProps<
  typeof PopoverPrimitive.Content
>["style"];

const toPopoverStyle = (
  style: CalendarWebContentSharedProps["style"],
): PopoverContentStyle => {
  if (!style) return undefined;
  const flattened = StyleSheet.flatten(style);
  return (flattened ?? undefined) as PopoverContentStyle;
};

const CalendarPopoverContent = ({
  value,
  minDate,
  maxDate,
  locale,
  firstDayOfWeek,
  calendarProps,
  title,
  todayLabel,
  todayDisabled,
  portalHost,
  onSelect,
  onTodayPress,
  className,
  style,
  ...props
}: CalendarWebContentSharedProps) => {
  const hasHeader = title !== undefined || todayLabel !== undefined;
  return (
    <PopoverPrimitive.Portal hostName={portalHost}>
      <PopoverPrimitive.Content
        align="start"
        side="bottom"
        sideOffset={6}
        avoidCollisions
        style={toPopoverStyle(style)}
        className={cn(
          "animate-in fade-in-0 zoom-in-95 pointer-events-auto max-h-[min(var(--radix-popover-content-available-height),calc(100dvh-24px))] w-70 overflow-y-auto rounded-xl border border-glass-border bg-popover p-3 shadow-xl shadow-black/40 outline-hidden motion-reduce:animate-none",
          Z_INDEX.popover,
          className,
        )}
        {...props}
      >
        {hasHeader && (
          <View className="mb-1.5 flex-row items-center justify-between gap-2 border-b border-border-subtle pb-1.5">
            <View className="min-w-0 flex-1">
              {title !== undefined && (
                <Text
                  numberOfLines={2}
                  className="font-sans-semibold text-xs leading-4 text-muted-foreground"
                >
                  {title}
                </Text>
              )}
            </View>
            {todayLabel !== undefined && (
              <CalendarTodayButton
                label={todayLabel}
                disabled={todayDisabled}
                compact
                onPress={onTodayPress}
              />
            )}
          </View>
        )}
        <WebCalendarGrid
          value={value}
          minDate={minDate}
          maxDate={maxDate}
          locale={locale}
          firstDayOfWeek={firstDayOfWeek}
          calendarProps={calendarProps}
          containerHeight={POPOVER_CALENDAR_CONTAINER_HEIGHT}
          weekdaysHeight={POPOVER_CALENDAR_WEEKDAYS_HEIGHT}
          onSelect={onSelect}
        />
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
};

interface CalendarMobileSheetContentProps extends CalendarWebContentSharedProps {
  readonly open: boolean;
  readonly onOpenChange: CalendarDateOpenChangeHandler;
  readonly closeLabel: string | undefined;
}

const CalendarMobileSheetContent = ({
  open,
  onOpenChange,
  value,
  minDate,
  maxDate,
  locale,
  firstDayOfWeek,
  calendarProps,
  title,
  todayLabel,
  closeLabel,
  todayDisabled,
  portalHost,
  onSelect,
  onTodayPress,
  className,
  ...props
}: CalendarMobileSheetContentProps) => (
  <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal hostName={portalHost}>
      <DialogPrimitive.Overlay
        className={cn(
          "animate-in fade-in-0 fixed inset-0 flex items-stretch justify-end bg-black/75 duration-180 motion-reduce:animate-none",
          Z_INDEX.popover,
        )}
      >
        <DialogPrimitive.Content
          className={cn(
            "animate-in fade-in-0 slide-in-from-bottom-4 flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-b-0 border-glass-border bg-popover pb-safe shadow-lg shadow-black/25 duration-180 motion-reduce:animate-none",
            className,
          )}
          {...props}
        >
          <View className="flex-row items-center justify-between gap-2 border-b border-border-subtle px-5 pt-4 pb-3">
            <View className="min-w-0 flex-1">
              {title !== undefined && (
                <DialogPrimitive.Title
                  numberOfLines={2}
                  className="font-sans-semibold text-base leading-5 text-foreground"
                >
                  {title}
                </DialogPrimitive.Title>
              )}
            </View>
            <View className="flex-row items-center gap-1">
              {todayLabel !== undefined && (
                <CalendarTodayButton
                  label={todayLabel}
                  disabled={todayDisabled}
                  onPress={onTodayPress}
                />
              )}
              <DialogPrimitive.Close
                role="button"
                aria-label={closeLabel}
                className={cn(CALENDAR_CLOSE_BUTTON_CLASS, CLOSE_WEB_CLASS)}
              >
                <Icon
                  as={X}
                  aria-hidden={true}
                  className="size-5 shrink-0 text-foreground-secondary"
                />
              </DialogPrimitive.Close>
            </View>
          </View>
          <View className="px-4 pt-3 pb-4">
            <WebCalendarGrid
              value={value}
              minDate={minDate}
              maxDate={maxDate}
              locale={locale}
              firstDayOfWeek={firstDayOfWeek}
              calendarProps={calendarProps}
              containerHeight={SHEET_CALENDAR_CONTAINER_HEIGHT}
              weekdaysHeight={SHEET_CALENDAR_WEEKDAYS_HEIGHT}
              onSelect={onSelect}
            />
          </View>
        </DialogPrimitive.Content>
      </DialogPrimitive.Overlay>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
);

const CalendarDateFieldContent = ({
  locale,
  firstDayOfWeek,
  calendarProps,
  title: propTitle,
  todayLabel: propTodayLabel,
  closeLabel: propCloseLabel,
  portalHost,
  className,
  ...props
}: CalendarDateFieldContentProps) => {
  const isMobile = useWebIsMobile();
  const {
    value,
    open,
    setOpen,
    minDate,
    maxDate,
    title,
    todayLabel,
    closeLabel,
    todayDisabled,
    handleSelect,
    handleTodayPress,
  } = useCalendarDateFieldContentModel({
    title: propTitle,
    todayLabel: propTodayLabel,
    closeLabel: propCloseLabel,
  });

  if (isMobile) {
    return (
      <CalendarMobileSheetContent
        open={open}
        onOpenChange={setOpen}
        value={value}
        minDate={minDate}
        maxDate={maxDate}
        locale={locale}
        firstDayOfWeek={firstDayOfWeek}
        calendarProps={calendarProps}
        title={title}
        todayLabel={todayLabel}
        closeLabel={closeLabel}
        todayDisabled={todayDisabled}
        portalHost={portalHost}
        onSelect={handleSelect}
        onTodayPress={handleTodayPress}
        className={className}
        {...props}
      />
    );
  }

  return (
    <CalendarPopoverContent
      value={value}
      minDate={minDate}
      maxDate={maxDate}
      locale={locale}
      firstDayOfWeek={firstDayOfWeek}
      calendarProps={calendarProps}
      title={title}
      todayLabel={todayLabel}
      todayDisabled={todayDisabled}
      portalHost={portalHost}
      onSelect={handleSelect}
      onTodayPress={handleTodayPress}
      className={className}
      {...props}
    />
  );
};

export {
  CalendarDateField,
  CalendarDateFieldContent,
  CalendarDateFieldTrigger,
  CalendarDateFieldValue,
  useCalendarDateField,
  type CalendarDateChangeHandler,
  type CalendarDateFieldCalendarProps,
  type CalendarDateFieldContentProps,
  type CalendarDateFieldContextValue,
  type CalendarDateFieldProps,
  type CalendarDateFieldTriggerProps,
  type CalendarDateFieldValueProps,
  type CalendarDateFieldValueState,
  type CalendarDateFormatHandler,
  type CalendarDateOpenChangeHandler,
};
