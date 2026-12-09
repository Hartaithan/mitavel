import { cn, mergeClassNames, mergeStyles } from "@/utils/styles";
import { type ComponentProps, type FC } from "react";
import DateTimePicker from "react-native-ui-datepicker";
import { useCSSVariable } from "uniwind";

type CalendarProps = ComponentProps<typeof DateTimePicker>;
type CalendarSingleProps = Extract<CalendarProps, { mode: "single" }>;
type CalendarClassNames = NonNullable<CalendarProps["classNames"]>;
type CalendarStyles = NonNullable<CalendarProps["styles"]>;

const DEFAULT_CALENDAR_CLASS_NAMES: CalendarClassNames = {
  header: "mb-2",
  month_selector_label: "text-base font-semibold text-foreground",
  year_selector_label: "text-base font-semibold text-foreground",
  button_prev: "items-center justify-center rounded-md p-1.5 active:bg-accent",
  button_next: "items-center justify-center rounded-md p-1.5 active:bg-accent",
  weekdays: "mb-1",
  weekday_label: "text-xs font-medium uppercase text-muted-foreground",
  day_cell: "p-0.5",
  day: "rounded-md active:bg-accent",
  day_label: "text-sm font-normal text-foreground",
  today: "rounded-md border border-border bg-accent",
  today_label: "text-sm font-semibold text-accent-foreground",
  selected: "rounded-md bg-primary active:opacity-90",
  selected_label: "text-sm font-semibold text-primary-foreground",
  range_fill: "bg-accent",
  range_start: "rounded-md bg-primary",
  range_start_label: "text-sm font-semibold text-primary-foreground",
  range_end: "rounded-md bg-primary",
  range_end_label: "text-sm font-semibold text-primary-foreground",
  range_middle: "bg-transparent",
  range_middle_label: "text-sm text-accent-foreground",
  outside_label: "text-sm text-muted-foreground opacity-50",
  disabled_label: "text-sm text-muted-foreground opacity-30",
  month: "rounded-md border border-border active:bg-accent",
  month_label: "text-sm font-medium text-foreground",
  selected_month: "rounded-md border-primary bg-primary",
  selected_month_label: "text-sm font-semibold text-primary-foreground",
  year: "rounded-md border border-border active:bg-accent",
  year_label: "text-sm font-medium text-foreground",
  selected_year: "rounded-md border-primary bg-primary",
  selected_year_label: "text-sm font-semibold text-primary-foreground",
  active_year: "rounded-md border-border bg-accent",
  active_year_label: "text-sm font-semibold text-accent-foreground",
};

const getDefaultStyles = (
  color: string | number | undefined,
): CalendarStyles => {
  if (typeof color !== "string") return {};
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
  const foregroundColor = useCSSVariable("--color-foreground");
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
