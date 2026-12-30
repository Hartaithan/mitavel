import { Z_INDEX } from "@/constants/z-index";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { Calendar, type CalendarSingleProps } from "@/ui/calendar";
import {
  calendarCloseButtonClass,
  CalendarDateFieldContext,
  calendarTodayButtonVariants,
  calendarTriggerVariants,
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
import {
  preservePopoverExternalFocus,
  shouldDismissPopoverOnBlur,
} from "@/utils/web-popover-dismiss";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import * as DialogPrimitive from "@rn-primitives/dialog";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react-native";
import * as React from "react";
import { Pressable, View, type GestureResponderEvent } from "react-native";

interface WebCalendarContextValue {
  readonly isMobile: boolean;
  readonly triggerRef: React.RefObject<HTMLElement | null>;
}

const WebCalendarContext = React.createContext<
  WebCalendarContextValue | undefined
>(undefined);

const useWebCalendarContext = (): WebCalendarContextValue => {
  const context = React.useContext(WebCalendarContext);
  if (context === undefined) {
    throw new Error(
      "useWebCalendarContext must be used within a CalendarDateField",
    );
  }
  return context;
};

const assignTriggerRef = (
  triggerRef: React.RefObject<HTMLElement | null>,
  forwardedRef: CalendarDateFieldTriggerProps["ref"],
  node: React.ComponentRef<typeof Pressable> | null,
): void => {
  triggerRef.current =
    typeof HTMLElement !== "undefined" && node instanceof HTMLElement
      ? node
      : null;
  if (typeof forwardedRef === "function") {
    forwardedRef(node);
  } else if (forwardedRef) {
    forwardedRef.current = node;
  }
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
  const triggerRef = React.useRef<HTMLElement | null>(null);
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
      <WebCalendarContext.Provider value={{ isMobile: true, triggerRef }}>
        <CalendarDateFieldContext.Provider value={contextValue}>
          <View className={cn("w-full", className)} {...props} />
        </CalendarDateFieldContext.Provider>
      </WebCalendarContext.Provider>
    );
  }

  return (
    <WebCalendarContext.Provider value={{ isMobile: false, triggerRef }}>
      <PopoverPrimitive.Root
        open={contextValue.open}
        onOpenChange={contextValue.setOpen}
      >
        <CalendarDateFieldContext.Provider value={contextValue}>
          <View className={cn("w-full", className)} {...props} />
        </CalendarDateFieldContext.Provider>
      </PopoverPrimitive.Root>
    </WebCalendarContext.Provider>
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
      calendarTriggerVariants({ disabled: isDisabled }),
      "cursor-pointer transition-colors outline-none hover:border-subtle-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 aria-expanded:border-ring aria-invalid:border-negative aria-invalid:ring-negative/30 motion-reduce:transition-none",
      isDisabled && "pointer-events-none cursor-not-allowed",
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
  ref,
  disabled: propDisabled,
  onPress,
  ...props
}: CalendarDateFieldTriggerProps) => {
  const { isMobile, triggerRef } = useWebCalendarContext();
  const { open, setOpen, disabled } = useCalendarDateField();
  const isDisabled = Boolean(disabled || propDisabled);

  const handlePress = (event: GestureResponderEvent) => {
    if (isDisabled) return;
    setOpen(!open);
    onPress?.(event);
  };

  const handleRef = (node: React.ComponentRef<typeof Pressable> | null) => {
    assignTriggerRef(triggerRef, ref, node);
  };

  const buttonProps = {
    ...props,
    ref: handleRef,
    open,
    isDisabled,
    onPress: handlePress,
  };
  if (isMobile) return <CalendarTriggerButton {...buttonProps} />;

  return (
    <PopoverPrimitive.Trigger asChild disabled={isDisabled}>
      <CalendarTriggerButton {...buttonProps} />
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
      calendarTodayButtonVariants({ compact, disabled }),
      "cursor-pointer transition-colors outline-none hover:bg-accent/60 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 motion-reduce:transition-none",
      disabled && "pointer-events-none cursor-not-allowed",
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
  readonly onSelect: CalendarSingleProps["onChange"];
  readonly onTodayPress: () => void;
}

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
  onSelect,
  onTodayPress,
  className,
  ...props
}: CalendarWebContentSharedProps) => {
  const { setOpen } = useCalendarDateField();
  const { triggerRef } = useWebCalendarContext();
  const hasHeader = title !== undefined || todayLabel !== undefined;

  // close when focus moves to an outside control (Pressable stops click propagation and breaks radix's deferred dismiss)
  const handleBlur: React.FocusEventHandler<HTMLDivElement> = (event) => {
    if (shouldDismissPopoverOnBlur(event, triggerRef.current)) setOpen(false);
  };

  // keep focus on the clicked sibling/external control instead of letting radix refocus the calendar trigger
  const handleCloseAutoFocus = (event: Event) => {
    preservePopoverExternalFocus(event, triggerRef.current);
  };

  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align="start"
        side="bottom"
        sideOffset={6}
        avoidCollisions
        onBlur={handleBlur}
        onCloseAutoFocus={handleCloseAutoFocus}
      >
        <View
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
        </View>
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  );
};

interface CalendarMobileSheetContentProps extends CalendarWebContentSharedProps {
  readonly open: boolean;
  readonly onOpenChange: CalendarDateOpenChangeHandler;
  readonly closeLabel: string | undefined;
  readonly portalHost?: string;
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
                className={cn(
                  calendarCloseButtonClass,
                  "cursor-pointer transition-colors outline-none hover:bg-secondary focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                )}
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
  const { isMobile } = useWebCalendarContext();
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
