import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import { z } from "zod";

export const calendarDateSchema = z.custom<CalendarDate>(
  (value) => typeof value === "string" && isValidCalendarDate(value),
  "Invalid calendar date. Expected YYYY-MM-DD.",
) satisfies z.ZodType<CalendarDate>;
