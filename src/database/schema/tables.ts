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
  ReadModelLifecycleStatus,
  ReadModelSparklineTrend,
  SparklinePoints,
} from "@/database/models/read-model-types";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  InstrumentKind,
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
    displayCurrency: text("display_currency").$type<CurrencyCode>().notNull(),
  },
  (t) => [check("chk_fx_meta_singleton", sql`${t.id} = 1`)],
);

export const fxRates = sqliteTable(
  "fx_rates",
  {
    currency: text("currency").$type<CurrencyCode>().primaryKey(),
    toDisplayMultiplier: real("to_display_multiplier").notNull(),
  },
  (t) => [
    check(
      "chk_fx_rates_positive_multiplier",
      sql`${t.toDisplayMultiplier} > 0`,
    ),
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
