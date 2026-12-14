import type {
  CashFlowCadence,
  CashFlowDirection,
  CashFlowRule,
  CashFlowSchedule,
  OneOffCashFlowSchedule,
  RecurringCashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import { calendarDateSchema } from "@/store/schema/calendar-date";
import { z } from "zod";

export const cashFlowDirectionSchema = z.enum([
  "contribution",
  "withdrawal",
]) satisfies z.ZodType<CashFlowDirection>;

export const cashFlowCadenceSchema = z.enum([
  "weekly",
  "biweekly",
  "monthly",
  "quarterly",
  "annual",
]) satisfies z.ZodType<CashFlowCadence>;

const oneOffCashFlowScheduleSchema = z.object({
  kind: z.literal("one_off"),
  date: calendarDateSchema,
}) satisfies z.ZodType<OneOffCashFlowSchedule>;

const recurringCashFlowScheduleSchema = z.object({
  kind: z.literal("recurring"),
  cadence: cashFlowCadenceSchema,
  startDate: calendarDateSchema,
  endDate: calendarDateSchema.optional(),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
}) satisfies z.ZodType<RecurringCashFlowSchedule>;

export const cashFlowScheduleSchema = z.discriminatedUnion("kind", [
  oneOffCashFlowScheduleSchema,
  recurringCashFlowScheduleSchema,
]) satisfies z.ZodType<CashFlowSchedule>;

export const cashFlowRuleSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  direction: cashFlowDirectionSchema,
  targetInstrumentId: z.string().min(1),
  amount: z.number().finite().positive(),
  schedule: cashFlowScheduleSchema,
}) satisfies z.ZodType<CashFlowRule>;
