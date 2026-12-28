import { useThemeColor } from "@/hooks/use-theme-color";
import { cn, mergeClassNames, mergeStyles } from "@/utils/styles";
import { type ComponentProps, type FC } from "react";
import DateTimePicker from "react-native-ui-datepicker";

type CalendarProps = ComponentProps<typeof DateTimePicker>;
type CalendarSingleProps = Extract<CalendarProps, { mode: "single" }>;
type CalendarClassNames = NonNullable<CalendarProps["classNames"]>;
type CalendarStyles = NonNullable<CalendarProps["styles"]>;

const DEFAULT_CALENDAR_CLASS_NAMES: CalendarClassNames = {
  header: "mb-1",
  month_selector_label: "text-sm font-sans-medium text-foreground",
  year_selector_label: "text-sm font-sans-medium tabular-nums text-foreground",
  button_prev: "items-center justify-center rounded-md p-1.5 active:bg-accent",
  button_next: "items-center justify-center rounded-md p-1.5 active:bg-accent",
  weekdays: "mb-1",
  weekday_label: "text-xs font-sans text-muted-foreground",
  day_cell: "p-0.5",
  day: "rounded-lg active:bg-accent",
  day_label: "text-sm font-sans tabular-nums text-foreground",
  today: "rounded-lg border border-input bg-secondary/55",
  today_label: "text-sm font-sans-medium tabular-nums text-foreground",
  selected: "rounded-lg bg-primary active:bg-primary active:opacity-90",
  selected_label:
    "text-sm font-sans-semibold tabular-nums text-primary-foreground",
  range_fill: "bg-accent",
  range_start: "rounded-lg bg-primary active:bg-primary active:opacity-90",
  range_start_label:
    "text-sm font-sans-medium tabular-nums text-primary-foreground",
  range_end: "rounded-lg bg-primary active:bg-primary active:opacity-90",
  range_end_label:
    "text-sm font-sans-medium tabular-nums text-primary-foreground",
  range_middle: "bg-transparent",
  range_middle_label: "text-sm tabular-nums text-accent-foreground",
  outside_label: "text-sm tabular-nums text-muted-foreground opacity-45",
  disabled_label: "text-sm tabular-nums text-muted-foreground opacity-30",
  month: "rounded-lg border border-border active:bg-accent",
  month_label: "text-sm font-sans-medium text-foreground",
  selected_month:
    "rounded-lg border-primary bg-primary active:bg-primary active:opacity-90",
  selected_month_label: "text-sm font-sans-medium text-primary-foreground",
  year: "rounded-lg border border-border active:bg-accent",
  year_label: "text-sm font-sans-medium tabular-nums text-foreground",
  selected_year:
    "rounded-lg border-primary bg-primary active:bg-primary active:opacity-90",
  selected_year_label:
    "text-sm font-sans-medium tabular-nums text-primary-foreground",
  active_year: "rounded-lg border-border bg-accent",
  active_year_label:
    "text-sm font-sans-medium tabular-nums text-accent-foreground",
};

const getDefaultStyles = (color: string | undefined): CalendarStyles => {
  if (!color) return {};
  return {
    button_prev_image: { tintColor: color },
    button_next_image: { tintColor: color },
  };
};

const Calendar: FC<CalendarProps> = ({
  className,
  classNames,
  styles,
  showOutsideDays = true,
  ...props
}) => {
  const foregroundColor = useThemeColor("--color-foreground");
  const defaultStyles: CalendarStyles = getDefaultStyles(foregroundColor);
  return (
    <DateTimePicker
      className={cn("w-full", className)}
      showOutsideDays={showOutsideDays}
      classNames={mergeClassNames(DEFAULT_CALENDAR_CLASS_NAMES, classNames)}
      styles={mergeStyles(defaultStyles, styles)}
      {...props}
    />
  );
};

export {
  Calendar,
  DEFAULT_CALENDAR_CLASS_NAMES,
  type CalendarProps,
  type CalendarSingleProps,
};
