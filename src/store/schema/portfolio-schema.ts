import { validateProjectionInput } from "@/features/projection-engine/engine/portfolio-validation";
import {
  MAX_HORIZON_MONTHS,
  MIN_HORIZON_MONTHS,
} from "@/features/projection-engine/engine/validation";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { assertValidCashFlowRules } from "@/features/projection-engine/utils/cash-flow-schedule";
import { calendarDateSchema } from "@/store/schema/calendar-date";
import { cashFlowRuleSchema } from "@/store/schema/cash-flow-schema";
import { projectionInstrumentSchema } from "@/store/schema/instrument-schema";
import { z } from "zod";

export const PORTFOLIO_SCHEMA_VERSION = 1 as const;

export interface PortfolioSnapshot {
  readonly instruments: readonly ProjectionInstrument[];
  readonly cashFlowRules: readonly CashFlowRule[];
  readonly calculationAnchorDate: CalendarDate;
  readonly horizonMonths: number;
}

export interface PersistedPortfolioData {
  readonly savedBaseline: PortfolioSnapshot;
  readonly workingDraft: PortfolioSnapshot;
}

export interface PersistedPortfolioEnvelope extends PersistedPortfolioData {
  readonly schemaVersion: typeof PORTFOLIO_SCHEMA_VERSION;
}

export const portfolioSnapshotSchema = z
  .object({
    instruments: z.array(projectionInstrumentSchema),
    cashFlowRules: z.array(cashFlowRuleSchema),
    calculationAnchorDate: calendarDateSchema,
    horizonMonths: z
      .number()
      .int()
      .min(MIN_HORIZON_MONTHS)
      .max(MAX_HORIZON_MONTHS),
  })
  .superRefine((snapshot, ctx) => {
    try {
      validateProjectionInput(snapshot);
      assertValidCashFlowRules(snapshot.cashFlowRules);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Invalid portfolio snapshot.";
      ctx.addIssue({
        code: "custom",
        message,
      });
    }
  }) satisfies z.ZodType<PortfolioSnapshot>;

export const persistedPortfolioDataSchema = z.object({
  savedBaseline: portfolioSnapshotSchema,
  workingDraft: portfolioSnapshotSchema,
}) satisfies z.ZodType<PersistedPortfolioData>;

export const persistedPortfolioEnvelopeSchema =
  persistedPortfolioDataSchema.extend({
    schemaVersion: z.literal(PORTFOLIO_SCHEMA_VERSION),
  }) satisfies z.ZodType<PersistedPortfolioEnvelope>;
