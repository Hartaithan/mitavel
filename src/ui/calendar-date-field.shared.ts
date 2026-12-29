import type { CalendarSingleProps } from "@/ui/calendar";
import type { Text } from "@/ui/text";
import {
  isCalendarDateInBounds,
  normalizeCalendarDate,
  resolveCalendarDateSelection,
  type CalendarDateBounds,
  type CalendarDateBoundValue,
  type CalendarDateInput,
} from "@/utils/calendar-date";
import { cn } from "@/utils/styles";
import { cva } from "class-variance-authority";
import * as React from "react";
import type { Pressable, View } from "react-native";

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
  readonly title: string | undefined;
  readonly todayLabel: string | undefined;
  readonly closeLabel: string | undefined;
}

interface CalendarDateFieldOwnProps extends CalendarDateBounds {
  readonly value?: CalendarDateFieldValueState;
  readonly onChange?: CalendarDateChangeHandler;
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: CalendarDateOpenChangeHandler;
  readonly closeOnSelect?: boolean;
  readonly disabled?: boolean;
  readonly title?: string;
  readonly todayLabel?: string;
  readonly closeLabel?: string;
}

type CalendarDateFieldProps = React.ComponentProps<typeof View> &
  CalendarDateFieldOwnProps;

type OmittedTriggerKeys = "children";

interface CalendarDateFieldTriggerOwnProps {
  readonly children?: React.ReactNode;
}

type CalendarDateFieldTriggerProps = Omit<
  React.ComponentProps<typeof Pressable>,
  OmittedTriggerKeys
> &
  CalendarDateFieldTriggerOwnProps;

interface CalendarDateFieldValueOwnProps {
  readonly formatDate?: CalendarDateFormatHandler;
  readonly placeholder?: string;
}

type CalendarDateFieldValueProps = React.ComponentProps<typeof Text> &
  CalendarDateFieldValueOwnProps;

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
  readonly title?: string;
  readonly todayLabel?: string;
  readonly closeLabel?: string;
  readonly portalHost?: string;
}

type CalendarDateFieldContentProps = React.ComponentProps<typeof View> &
  CalendarDateFieldContentOwnProps;

interface CalendarDateSelectionOptions extends CalendarDateBounds {
  readonly onChange?: CalendarDateChangeHandler;
  readonly closeOnSelect: boolean;
  readonly setOpen: CalendarDateOpenChangeHandler;
}

const calendarTriggerVariants = cva(
  "min-h-11 flex-row items-center justify-between gap-2 rounded-xl border border-input bg-secondary/55 px-3 py-2 active:bg-secondary/80 lg:min-h-10",
  {
    variants: {
      open: {
        true: "border-ring",
        false: "",
      },
      disabled: {
        true: "opacity-50",
        false: "",
      },
    },
    defaultVariants: {
      open: false,
      disabled: false,
    },
  },
);

const calendarTodayButtonVariants = cva(
  "items-center justify-center active:bg-accent/60",
  {
    variants: {
      compact: {
        true: "h-7 rounded-md px-2",
        false: "min-h-11 rounded-lg px-3 lg:min-h-9",
      },
      disabled: {
        true: "opacity-40",
        false: "",
      },
    },
    defaultVariants: {
      compact: false,
      disabled: false,
    },
  },
);

const calendarCloseButtonClass = cn(
  "min-h-11 min-w-11 items-center justify-center rounded-full bg-glass-control active:bg-secondary lg:min-h-9 lg:min-w-9",
);

const POPOVER_CALENDAR_CONTAINER_HEIGHT = 228;
const POPOVER_CALENDAR_WEEKDAYS_HEIGHT = 28;
const SHEET_CALENDAR_CONTAINER_HEIGHT = 276;
const SHEET_CALENDAR_WEEKDAYS_HEIGHT = 32;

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

const useCalendarDateFieldState = ({
  value,
  onChange,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  closeOnSelect = true,
  minDate,
  maxDate,
  disabled = false,
  title,
  todayLabel,
  closeLabel,
}: CalendarDateFieldOwnProps): CalendarDateFieldContextValue => {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const effectiveOpen = isOpen && !disabled;

  const setOpen: CalendarDateOpenChangeHandler = (nextOpen) => {
    if (!isControlled) setUncontrolledOpen(nextOpen);
    onOpenChange?.(nextOpen);
  };

  return {
    value,
    onChange,
    open: effectiveOpen,
    setOpen,
    closeOnSelect,
    minDate,
    maxDate,
    disabled,
    title,
    todayLabel,
    closeLabel,
  };
};

const formatCalendarDisplayDate = (
  value: CalendarDateFieldValueState | undefined,
  formatDate?: CalendarDateFormatHandler,
  placeholder?: string,
): string => {
  if (!value) return placeholder ?? "";
  return formatDate ? formatDate(value) : value;
};

const resolveTodayCalendarDate = (
  bounds?: CalendarDateBounds,
  now?: Date,
): string | null => {
  const todayIso = normalizeCalendarDate(now ?? new Date());
  if (!todayIso) return null;
  return isCalendarDateInBounds(todayIso, bounds) ? todayIso : null;
};

const commitCalendarDate = (
  isoDate: string | null,
  options: CalendarDateSelectionOptions,
): string | null => {
  if (!isoDate) return null;
  options.onChange?.(isoDate);
  if (options.closeOnSelect) options.setOpen(false);
  return isoDate;
};

const applyCalendarDateSelection = (
  input: CalendarDateInput,
  options: CalendarDateSelectionOptions,
): string | null =>
  commitCalendarDate(
    resolveCalendarDateSelection(input, {
      minDate: options.minDate,
      maxDate: options.maxDate,
    }),
    options,
  );

const applyTodayDateSelection = (
  options: CalendarDateSelectionOptions,
  now?: Date,
): string | null =>
  commitCalendarDate(
    resolveTodayCalendarDate(
      { minDate: options.minDate, maxDate: options.maxDate },
      now,
    ),
    options,
  );

interface CalendarDateFieldContentModelParams {
  readonly title?: string;
  readonly todayLabel?: string;
  readonly closeLabel?: string;
}

interface CalendarDateFieldContentModel {
  readonly value: CalendarDateFieldValueState | undefined;
  readonly open: boolean;
  readonly setOpen: CalendarDateOpenChangeHandler;
  readonly minDate: CalendarDateBoundValue;
  readonly maxDate: CalendarDateBoundValue;
  readonly title: string | undefined;
  readonly todayLabel: string | undefined;
  readonly closeLabel: string | undefined;
  readonly todayDisabled: boolean;
  readonly handleSelect: CalendarSingleProps["onChange"];
  readonly handleTodayPress: () => void;
}

const useCalendarDateFieldContentModel = ({
  title: propTitle,
  todayLabel: propTodayLabel,
  closeLabel: propCloseLabel,
}: CalendarDateFieldContentModelParams): CalendarDateFieldContentModel => {
  const {
    value,
    onChange,
    open,
    setOpen,
    closeOnSelect,
    minDate,
    maxDate,
    title: contextTitle,
    todayLabel: contextTodayLabel,
    closeLabel: contextCloseLabel,
  } = useCalendarDateField();

  const todayIso = resolveTodayCalendarDate({ minDate, maxDate });

  const handleSelect: CalendarSingleProps["onChange"] = ({ date }) => {
    applyCalendarDateSelection(date, {
      minDate,
      maxDate,
      onChange,
      closeOnSelect,
      setOpen,
    });
  };

  const handleTodayPress = () => {
    applyTodayDateSelection({
      minDate,
      maxDate,
      onChange,
      closeOnSelect,
      setOpen,
    });
  };

  return {
    value,
    open,
    setOpen,
    minDate,
    maxDate,
    title: propTitle ?? contextTitle,
    todayLabel: propTodayLabel ?? contextTodayLabel,
    closeLabel: propCloseLabel ?? contextCloseLabel,
    todayDisabled: todayIso === null,
    handleSelect,
    handleTodayPress,
  };
};

export {
  applyCalendarDateSelection,
  applyTodayDateSelection,
  calendarCloseButtonClass,
  CalendarDateFieldContext,
  calendarTodayButtonVariants,
  calendarTriggerVariants,
  formatCalendarDisplayDate,
  POPOVER_CALENDAR_CONTAINER_HEIGHT,
  POPOVER_CALENDAR_WEEKDAYS_HEIGHT,
  resolveTodayCalendarDate,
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
};
