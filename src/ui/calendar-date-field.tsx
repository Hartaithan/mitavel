import { BottomSheetSurface } from "@/ui/bottom-sheet-surface";
import { Calendar } from "@/ui/calendar";
import {
  CALENDAR_CLOSE_BUTTON_CLASS,
  CALENDAR_TODAY_BUTTON_CLASS,
  CALENDAR_TRIGGER_BASE_CLASS,
  CalendarDateFieldContext,
  formatCalendarDisplayDate,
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
import { cn } from "@/utils/styles";
import {
  Calendar as CalendarIcon,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react-native";
import { Pressable, View, type GestureResponderEvent } from "react-native";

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

  return (
    <CalendarDateFieldContext.Provider value={contextValue}>
      <View className={cn("w-full", className)} {...props} />
    </CalendarDateFieldContext.Provider>
  );
};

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
        CALENDAR_TRIGGER_BASE_CLASS,
        open && "border-ring",
        isDisabled && "opacity-50",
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

interface CalendarSheetHeaderProps {
  readonly title: string | undefined;
  readonly todayLabel: string | undefined;
  readonly closeLabel: string | undefined;
  readonly todayDisabled: boolean;
  readonly onTodayPress: () => void;
  readonly onClosePress: () => void;
}

const CalendarSheetHeader = ({
  title,
  todayLabel,
  closeLabel,
  todayDisabled,
  onTodayPress,
  onClosePress,
}: CalendarSheetHeaderProps) => (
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
    <View className="flex-row items-center gap-1">
      {todayLabel !== undefined && (
        <Pressable
          role="button"
          disabled={todayDisabled}
          onPress={onTodayPress}
          className={cn(
            CALENDAR_TODAY_BUTTON_CLASS,
            todayDisabled && "opacity-40",
          )}
        >
          <Text className="font-sans-medium text-sm text-primary">
            {todayLabel}
          </Text>
        </Pressable>
      )}
      <Pressable
        role="button"
        aria-label={closeLabel}
        accessibilityLabel={closeLabel}
        onPress={onClosePress}
        className={CALENDAR_CLOSE_BUTTON_CLASS}
      >
        <Icon
          as={X}
          aria-hidden={true}
          className="size-5 shrink-0 text-foreground-secondary"
        />
      </Pressable>
    </View>
  </View>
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

  return (
    <BottomSheetSurface
      open={open}
      onOpenChange={setOpen}
      layer="popover"
      portalHost={portalHost}
      className={className}
      {...props}
    >
      <CalendarSheetHeader
        title={title}
        todayLabel={todayLabel}
        closeLabel={closeLabel}
        todayDisabled={todayDisabled}
        onTodayPress={handleTodayPress}
        onClosePress={() => setOpen(false)}
      />
      <View className="px-4 pt-3 pb-4">
        <Calendar
          mode="single"
          date={toLocalCalendarDate(value)}
          minDate={toLocalCalendarDate(minDate)}
          maxDate={toLocalCalendarDate(maxDate)}
          locale={locale}
          firstDayOfWeek={firstDayOfWeek}
          containerHeight={SHEET_CALENDAR_CONTAINER_HEIGHT}
          weekdaysHeight={SHEET_CALENDAR_WEEKDAYS_HEIGHT}
          onChange={handleSelect}
          {...calendarProps}
        />
      </View>
    </BottomSheetSurface>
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
