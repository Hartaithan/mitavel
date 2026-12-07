import { Calendar, type CalendarSingleProps } from "@/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import type { TriggerRef } from "@rn-primitives/popover";
import dayjs from "dayjs";
import { type ComponentProps, type FC, type ReactNode, useRef } from "react";
import { Platform, Pressable } from "react-native";

const DATE_FORMAT = "YYYY-MM-DD";

interface DatePickerProps {
  value?: string | null;
  onChange?: (date: string) => void;
  placeholder?: string;
  formatValue?: (date: string) => string;
  disabled?: boolean;
  closeOnSelect?: boolean;
  minDate?: string;
  maxDate?: string;
  locale?: string;
  firstDayOfWeek?: number;
  className?: string;
  textClassName?: string;
  contentClassName?: string;
  align?: ComponentProps<typeof PopoverContent>["align"];
  sideOffset?: number;
  portalHost?: string;
  icon?: ReactNode;
  calendarProps?: Omit<
    CalendarSingleProps,
    | "mode"
    | "date"
    | "onChange"
    | "minDate"
    | "maxDate"
    | "locale"
    | "firstDayOfWeek"
  >;
}

const DatePicker: FC<DatePickerProps> = ({
  value,
  onChange,
  placeholder = "Pick a date",
  formatValue,
  disabled = false,
  closeOnSelect = true,
  minDate,
  maxDate,
  locale,
  firstDayOfWeek,
  className,
  textClassName,
  contentClassName,
  align = "start",
  sideOffset = 4,
  portalHost,
  icon,
  calendarProps,
}) => {
  const triggerRef = useRef<TriggerRef>(null);

  const handleSelect: CalendarSingleProps["onChange"] = ({ date }) => {
    if (!date) return;

    const formatted = dayjs(date).format(DATE_FORMAT);
    onChange?.(formatted);

    if (closeOnSelect) triggerRef.current?.close();
  };

  const displayValue = value
    ? formatValue
      ? formatValue(value)
      : value
    : placeholder;

  return (
    <Popover>
      <PopoverTrigger ref={triggerRef} asChild>
        <Pressable
          role="button"
          disabled={disabled}
          className={cn(
            "flex h-10 w-full min-w-0 flex-row items-center gap-2 rounded-md border border-input bg-background px-3 py-1 shadow-sm shadow-black/5 active:bg-accent/50 sm:h-9 dark:bg-input/30",
            disabled &&
              cn(
                "opacity-50",
                Platform.select({
                  web: "pointer-events-none cursor-not-allowed",
                }),
              ),
            Platform.select({
              web: "transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
            }),
            className,
          )}
        >
          {icon}
          <Text
            className={cn(
              "text-base leading-5 text-foreground",
              Platform.select({ web: "md:text-sm" }),
              !value && "text-muted-foreground",
              textClassName,
            )}
          >
            {displayValue}
          </Text>
        </Pressable>
      </PopoverTrigger>
      <PopoverContent
        align={align}
        sideOffset={sideOffset}
        portalHost={portalHost}
        className={cn("w-80 p-3", contentClassName)}
      >
        <Calendar
          mode="single"
          date={value ? dayjs(value) : undefined}
          minDate={minDate ? dayjs(minDate) : undefined}
          maxDate={maxDate ? dayjs(maxDate) : undefined}
          locale={locale}
          firstDayOfWeek={firstDayOfWeek}
          onChange={handleSelect}
          {...calendarProps}
        />
      </PopoverContent>
    </Popover>
  );
};

export { DatePicker, type DatePickerProps };
