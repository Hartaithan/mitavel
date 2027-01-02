import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

import type {
  ReadModelCashFlowTargetIssue,
  ReadModelDraftStatus,
  ReadModelLifecycleStatus,
  ReadModelSparklineTrend,
  SparklinePoints,
} from "@/database/models/read-model-types";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowCadence,
  CashFlowDirection,
  CashFlowRule,
  CashFlowRuleId,
  CashFlowSchedule,
} from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  InstrumentKind,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { MaturityOutcome } from "@/features/projection-engine/models/maturity";
import type { CurrencyCode } from "@/models/currency";

export const rmMeta = sqliteTable(
  "rm_meta",
  {
    id: integer("id").primaryKey(),
    engineVersion: integer("engine_version").notNull(),
    simHash: text("sim_hash").notNull(),
    maxComputedMonths: integer("max_computed_months").notNull(),
    anchorDate: text("anchor_date").$type<CalendarDate>().notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [check("chk_rm_meta_singleton", sql`${t.id} = 1`)],
);

export const fxMeta = sqliteTable(
  "fx_meta",
  {
    id: integer("id").primaryKey(),
    fxRevision: integer("fx_revision").notNull(),
    baseCurrency: text("base_currency").$type<CurrencyCode>().notNull(),
    displayCurrency: text("display_currency").$type<CurrencyCode>().notNull(),
  },
  (t) => [check("chk_fx_meta_singleton", sql`${t.id} = 1`)],
);

export const fxRates = sqliteTable(
  "fx_rates",
  {
    currency: text("currency").$type<CurrencyCode>().primaryKey(),
    sourceRate: real("source_rate").notNull(),
    toDisplayMultiplier: real("to_display_multiplier").notNull(),
  },
  (t) => [
    check("chk_fx_rates_positive_source_rate", sql`${t.sourceRate} > 0`),
    check(
      "chk_fx_rates_positive_multiplier",
      sql`${t.toDisplayMultiplier} > 0`,
    ),
  ],
);

export const rmDraftMeta = sqliteTable(
  "rm_draft_meta",
  {
    id: integer("id").primaryKey(),
    draftRevision: integer("draft_revision").notNull(),
    simHash: text("sim_hash").notNull(),
    anchorDate: text("anchor_date").$type<CalendarDate>().notNull(),
    horizonMonths: integer("horizon_months").notNull(),
    isDirty: integer("is_dirty", { mode: "boolean" }).notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (t) => [check("chk_rm_draft_meta_singleton", sql`${t.id} = 1`)],
);

export const rmDraftInstruments = sqliteTable(
  "rm_draft_instruments",
  {
    id: text("id").$type<InstrumentId>().primaryKey(),
    sourceOrdinal: integer("source_ordinal").notNull(),
    name: text("name").notNull(),
    kind: text("kind").$type<InstrumentKind>().notNull(),
    currency: text("currency")
      .$type<CurrencyCode>()
      .notNull()
      .references(() => fxRates.currency),
    balance: real("balance").notNull(),
    annualRate: real("annual_rate").notNull(),
    startDate: text("start_date").$type<CalendarDate>().notNull(),
    balanceAnchorDate: text("balance_anchor_date")
      .$type<CalendarDate>()
      .notNull(),
    maturityDate: text("maturity_date").$type<CalendarDate>(),
    replenishable: integer("replenishable", { mode: "boolean" }).notNull(),
    partialWithdrawalAllowed: integer("partial_withdrawal_allowed", {
      mode: "boolean",
    }).notNull(),
    routingTargetId: text("routing_target_id").$type<InstrumentId>(),
    maturityTargetId: text("maturity_target_id").$type<InstrumentId>(),
    rolloverSourceId: text("rollover_source_id").$type<InstrumentId>(),
    draftStatus: text("draft_status").$type<ReadModelDraftStatus>().notNull(),
    seedPayloadJson: text("seed_payload_json", { mode: "json" })
      .$type<ProjectionInstrument>()
      .notNull(),
  },
  (t) => [
    index("idx_rm_draft_instruments_source_ordinal").on(t.sourceOrdinal),
    index("idx_rm_draft_instruments_kind_maturity").on(t.kind, t.maturityDate),
    index("idx_rm_draft_instruments_routing_target").on(t.routingTargetId),
    index("idx_rm_draft_instruments_maturity_target").on(t.maturityTargetId),
    index("idx_rm_draft_instruments_rollover_source").on(t.rolloverSourceId),
  ],
);

export const rmCashFlowRules = sqliteTable(
  "rm_cash_flow_rules",
  {
    id: text("id").$type<CashFlowRuleId>().primaryKey(),
    sourceOrdinal: integer("source_ordinal").notNull(),
    name: text("name").notNull(),
    direction: text("direction").$type<CashFlowDirection>().notNull(),
    targetInstrumentId: text("target_instrument_id")
      .$type<InstrumentId>()
      .notNull(),
    amount: real("amount").notNull(),
    scheduleKind: text("schedule_kind")
      .$type<CashFlowSchedule["kind"]>()
      .notNull(),
    cadence: text("cadence").$type<CashFlowCadence>(),
    scheduleDate: text("schedule_date").$type<CalendarDate>().notNull(),
    endDate: text("end_date").$type<CalendarDate>(),
    dayOfMonth: integer("day_of_month"),
    draftStatus: text("draft_status").$type<ReadModelDraftStatus>().notNull(),
    targetIssueCode:
      text("target_issue_code").$type<ReadModelCashFlowTargetIssue>(),
    seedPayloadJson: text("seed_payload_json", { mode: "json" })
      .$type<CashFlowRule>()
      .notNull(),
  },
  (t) => [
    index("idx_rm_cash_flow_rules_source_ordinal").on(t.sourceOrdinal),
    index("idx_rm_cash_flow_rules_target_instrument").on(t.targetInstrumentId),
  ],
);

export const rmInstrumentMetrics = sqliteTable(
  "rm_instrument_metrics",
  {
    instrumentId: text("instrument_id").$type<InstrumentId>().primaryKey(),
    name: text("name").notNull(),
    nameLower: text("name_lower").notNull(),
    searchTextLower: text("search_text_lower").notNull(),
    kind: text("kind").$type<InstrumentKind>().notNull(),
    status: text("status").$type<ReadModelLifecycleStatus>().notNull(),
    statusRank: integer("status_rank").notNull(),
    currency: text("currency")
      .$type<CurrencyCode>()
      .notNull()
      .references(() => fxRates.currency),
    annualRate: real("annual_rate").notNull(),
    openingBalanceNative: real("opening_balance_native").notNull(),
    monthlyYieldNative: real("monthly_yield_native").notNull(),
    sparklinePointsJson: text("sparkline_points_json", { mode: "json" })
      .$type<SparklinePoints>()
      .notNull(),
    sparklineTrend: text("sparkline_trend")
      .$type<ReadModelSparklineTrend>()
      .notNull(),
    maturityDate: text("maturity_date").$type<CalendarDate>(),
    startDate: text("start_date").$type<CalendarDate>().notNull(),
  },
  (t) => [
    index("idx_rm_instrument_metrics_status_kind").on(t.statusRank, t.kind),
  ],
);

export const rmMonthlySeries = sqliteTable(
  "rm_monthly_series",
  {
    monthIndex: integer("month_index").notNull(),
    monthKey: text("month_key").notNull(),
    currency: text("currency")
      .$type<CurrencyCode>()
      .notNull()
      .references(() => fxRates.currency),
    activeBalance: real("active_balance").notNull(),
    idleCapital: real("idle_capital").notNull(),
    investedCapital: real("invested_capital").notNull(),
    netContributions: real("net_contributions").notNull(),
    paidInterest: real("paid_interest").notNull(),
    accruedInterest: real("accrued_interest").notNull(),
    monthlyRunRate: real("monthly_run_rate").notNull(),
    weightedRate: real("weighted_rate").notNull(),
  },
  (t) => [primaryKey({ columns: [t.monthIndex, t.currency] })],
);

export const rmMaturityEvents = sqliteTable(
  "rm_maturity_events",
  {
    id: integer("id").primaryKey({ autoIncrement: false }),
    date: text("date").$type<CalendarDate>().notNull(),
    monthIndex: integer("month_index").notNull(),
    instrumentId: text("instrument_id").$type<InstrumentId>().notNull(),
    instrumentName: text("instrument_name").notNull(),
    currency: text("currency")
      .$type<CurrencyCode>()
      .notNull()
      .references(() => fxRates.currency),
    actionKind: text("action_kind").$type<MaturityOutcome>().notNull(),
    principalNative: real("principal_native").notNull(),
    monthlyIncomeDeltaNative: real("monthly_income_delta_native").notNull(),
    targetInstrumentId: text("target_instrument_id").$type<InstrumentId>(),
  },
  (t) => [index("idx_rm_maturity_events_date").on(t.date)],
);
