import type {
  AtMaturityPayoutSchedule,
  CapitalizeInterestRouting,
  DayOfMonthPayoutSchedule,
  FirstDayOfMonthPayoutSchedule,
  InstrumentCapabilities,
  InterestRouting,
  LastDayOfMonthPayoutSchedule,
  PeriodicPayoutSchedule,
  ProjectionInstrument,
  SavingsAccountInstrument,
  SavingsAccrualBasis,
  SavingsPayoutSchedule,
  TermDepositInstrument,
  TermDepositPayoutSchedule,
  TransferInterestRouting,
  WithdrawInterestRouting,
} from "@/features/projection-engine/models/instrument";
import type {
  MaturityAction,
  RolloverMaturityAction,
  TransferMaturityAction,
  WithdrawMaturityAction,
} from "@/features/projection-engine/models/maturity";
import { calendarDateSchema } from "@/store/schema/calendar-date";
import { currencyCodeSchema } from "@/store/schema/settings-schema";
import { z } from "zod";

export const instrumentCapabilitiesSchema = z.object({
  replenishable: z.boolean(),
  partialWithdrawalAllowed: z.boolean(),
}) satisfies z.ZodType<InstrumentCapabilities>;

const firstDayOfMonthPayoutScheduleSchema = z.object({
  kind: z.literal("first_day_of_month"),
}) satisfies z.ZodType<FirstDayOfMonthPayoutSchedule>;

const lastDayOfMonthPayoutScheduleSchema = z.object({
  kind: z.literal("last_day_of_month"),
}) satisfies z.ZodType<LastDayOfMonthPayoutSchedule>;

const dayOfMonthPayoutScheduleSchema = z.object({
  kind: z.literal("day_of_month"),
  day: z.number().int().min(1).max(31),
}) satisfies z.ZodType<DayOfMonthPayoutSchedule>;

const atMaturityPayoutScheduleSchema = z.object({
  kind: z.literal("at_maturity"),
}) satisfies z.ZodType<AtMaturityPayoutSchedule>;

export const periodicPayoutScheduleSchema = z.discriminatedUnion("kind", [
  firstDayOfMonthPayoutScheduleSchema,
  lastDayOfMonthPayoutScheduleSchema,
  dayOfMonthPayoutScheduleSchema,
]) satisfies z.ZodType<PeriodicPayoutSchedule>;

export const termDepositPayoutScheduleSchema = z.discriminatedUnion("kind", [
  firstDayOfMonthPayoutScheduleSchema,
  lastDayOfMonthPayoutScheduleSchema,
  dayOfMonthPayoutScheduleSchema,
  atMaturityPayoutScheduleSchema,
]) satisfies z.ZodType<TermDepositPayoutSchedule>;

export const savingsPayoutScheduleSchema =
  periodicPayoutScheduleSchema satisfies z.ZodType<SavingsPayoutSchedule>;

export const savingsAccrualBasisSchema = z.enum([
  "daily_balance",
  "min_monthly_balance",
]) satisfies z.ZodType<SavingsAccrualBasis>;

const capitalizeInterestRoutingSchema = z.object({
  kind: z.literal("capitalize"),
}) satisfies z.ZodType<CapitalizeInterestRouting>;

const transferInterestRoutingSchema = z.object({
  kind: z.literal("transfer"),
  targetInstrumentId: z.string().min(1),
}) satisfies z.ZodType<TransferInterestRouting>;

const withdrawInterestRoutingSchema = z.object({
  kind: z.literal("withdraw"),
}) satisfies z.ZodType<WithdrawInterestRouting>;

export const interestRoutingSchema = z.discriminatedUnion("kind", [
  capitalizeInterestRoutingSchema,
  transferInterestRoutingSchema,
  withdrawInterestRoutingSchema,
]) satisfies z.ZodType<InterestRouting>;

const rolloverMaturityActionSchema = z.object({
  kind: z.literal("rollover"),
  targetInstrumentId: z.string().min(1),
  amount: z.number().finite().positive().optional(),
}) satisfies z.ZodType<RolloverMaturityAction>;

const transferMaturityActionSchema = z.object({
  kind: z.literal("transfer"),
  targetInstrumentId: z.string().min(1),
}) satisfies z.ZodType<TransferMaturityAction>;

const withdrawMaturityActionSchema = z.object({
  kind: z.literal("withdraw"),
}) satisfies z.ZodType<WithdrawMaturityAction>;

export const maturityActionSchema = z.discriminatedUnion("kind", [
  rolloverMaturityActionSchema,
  transferMaturityActionSchema,
  withdrawMaturityActionSchema,
]) satisfies z.ZodType<MaturityAction>;

const baseInstrumentShape = {
  id: z.string().min(1),
  name: z.string().optional(),
  currency: currencyCodeSchema,
  balance: z.number().finite().nonnegative(),
  annualRate: z.number().finite().nonnegative(),
  startDate: calendarDateSchema,
  balanceAnchorDate: calendarDateSchema,
  capabilities: instrumentCapabilitiesSchema,
  interestRouting: interestRoutingSchema,
};

export const termDepositInstrumentSchema = z.object({
  ...baseInstrumentShape,
  kind: z.literal("term_deposit"),
  maturityDate: calendarDateSchema,
  payoutSchedule: termDepositPayoutScheduleSchema,
  maturityAction: maturityActionSchema.optional(),
}) satisfies z.ZodType<TermDepositInstrument>;

export const savingsAccountInstrumentSchema = z.object({
  ...baseInstrumentShape,
  kind: z.literal("savings_account"),
  accrualBasis: savingsAccrualBasisSchema,
  payoutSchedule: savingsPayoutScheduleSchema,
}) satisfies z.ZodType<SavingsAccountInstrument>;

export const projectionInstrumentSchema = z.discriminatedUnion("kind", [
  termDepositInstrumentSchema,
  savingsAccountInstrumentSchema,
]) satisfies z.ZodType<ProjectionInstrument>;
