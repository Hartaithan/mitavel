import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { useI18n } from "@/i18n/hooks";
import {
  CalendarDateField,
  CalendarDateFieldContent,
  CalendarDateFieldTrigger,
  CalendarDateFieldValue,
} from "@/ui/calendar-date-field";
import { Popover, PopoverContent, PopoverTrigger } from "@/ui/popover";
import { Text } from "@/ui/text";
import { useState, type FC } from "react";

const OverviewScreen: FC = () => {
  const { t, formatters, definition } = useI18n();
  const [date, setDate] = useState<string>();

  return (
    <ScreenContainer title={t("nav.overview")}>
      <Text className="text-sm text-muted-foreground">
        {t("shell.placeholders.overview")}
      </Text>
      <Popover>
        <PopoverTrigger>
          <Text>Open</Text>
        </PopoverTrigger>
        <PopoverContent>
          <Text>Place content for the popover here.</Text>
        </PopoverContent>
      </Popover>
      <CalendarDateField
        value={date}
        onChange={setDate}
        todayLabel={t("common.today")}
        closeLabel={t("common.close")}
      >
        <CalendarDateFieldTrigger>
          <CalendarDateFieldValue
            formatDate={(iso) => formatters.formatCalendarDate(iso)}
            placeholder={t("datePicker.pickDate")}
          />
        </CalendarDateFieldTrigger>
        <CalendarDateFieldContent
          locale={definition.dayjsLocale}
          firstDayOfWeek={definition.firstDayOfWeek}
        />
      </CalendarDateField>
    </ScreenContainer>
  );
};

export default OverviewScreen;
