export const READ_MODEL_SCHEMA_SQL = `
CREATE TABLE "fx_meta" (
  "id" integer PRIMARY KEY,
  "fx_revision" integer NOT NULL,
  "base_currency" text NOT NULL,
  "display_currency" text NOT NULL,
  CONSTRAINT "chk_fx_meta_singleton" CHECK("id" = 1)
);

CREATE TABLE "fx_rates" (
  "currency" text PRIMARY KEY,
  "source_rate" real NOT NULL,
  "to_display_multiplier" real NOT NULL,
  CONSTRAINT "chk_fx_rates_positive_source_rate" CHECK("source_rate" > 0),
  CONSTRAINT "chk_fx_rates_positive_multiplier" CHECK("to_display_multiplier" > 0)
);

CREATE TABLE "rm_cash_flow_rules" (
  "id" text PRIMARY KEY,
  "source_ordinal" integer NOT NULL,
  "name" text NOT NULL,
  "direction" text NOT NULL,
  "target_instrument_id" text NOT NULL,
  "amount" real NOT NULL,
  "schedule_kind" text NOT NULL,
  "cadence" text,
  "schedule_date" text NOT NULL,
  "end_date" text,
  "day_of_month" integer,
  "draft_status" text NOT NULL,
  "target_issue_code" text,
  "seed_payload_json" text NOT NULL
);

CREATE TABLE "rm_draft_instruments" (
  "id" text PRIMARY KEY,
  "source_ordinal" integer NOT NULL,
  "name" text NOT NULL,
  "kind" text NOT NULL,
  "currency" text NOT NULL,
  "balance" real NOT NULL,
  "annual_rate" real NOT NULL,
  "start_date" text NOT NULL,
  "balance_anchor_date" text NOT NULL,
  "maturity_date" text,
  "replenishable" integer NOT NULL,
  "partial_withdrawal_allowed" integer NOT NULL,
  "routing_target_id" text,
  "maturity_target_id" text,
  "rollover_source_id" text,
  "draft_status" text NOT NULL,
  "seed_payload_json" text NOT NULL,
  CONSTRAINT "fk_rm_draft_instruments_currency_fx_rates_currency_fk" FOREIGN KEY ("currency") REFERENCES "fx_rates"("currency")
);

CREATE TABLE "rm_draft_meta" (
  "id" integer PRIMARY KEY,
  "draft_revision" integer NOT NULL,
  "sim_hash" text NOT NULL,
  "anchor_date" text NOT NULL,
  "horizon_months" integer NOT NULL,
  "is_dirty" integer NOT NULL,
  "updated_at" integer NOT NULL,
  CONSTRAINT "chk_rm_draft_meta_singleton" CHECK("id" = 1)
);

CREATE TABLE "rm_instrument_metrics" (
  "instrument_id" text PRIMARY KEY,
  "name" text NOT NULL,
  "name_lower" text NOT NULL,
  "search_text_lower" text NOT NULL,
  "kind" text NOT NULL,
  "status" text NOT NULL,
  "status_rank" integer NOT NULL,
  "currency" text NOT NULL,
  "annual_rate" real NOT NULL,
  "opening_balance_native" real NOT NULL,
  "monthly_yield_native" real NOT NULL,
  "sparkline_points_json" text NOT NULL,
  "sparkline_trend" text NOT NULL,
  "maturity_date" text,
  "start_date" text NOT NULL,
  CONSTRAINT "fk_rm_instrument_metrics_currency_fx_rates_currency_fk" FOREIGN KEY ("currency") REFERENCES "fx_rates"("currency")
);

CREATE TABLE "rm_maturity_events" (
  "id" integer PRIMARY KEY,
  "date" text NOT NULL,
  "month_index" integer NOT NULL,
  "instrument_id" text NOT NULL,
  "instrument_name" text NOT NULL,
  "currency" text NOT NULL,
  "action_kind" text NOT NULL,
  "principal_native" real NOT NULL,
  "monthly_income_delta_native" real NOT NULL,
  "target_instrument_id" text,
  CONSTRAINT "fk_rm_maturity_events_currency_fx_rates_currency_fk" FOREIGN KEY ("currency") REFERENCES "fx_rates"("currency")
);

CREATE TABLE "rm_meta" (
  "id" integer PRIMARY KEY,
  "engine_version" integer NOT NULL,
  "sim_hash" text NOT NULL,
  "max_computed_months" integer NOT NULL,
  "anchor_date" text NOT NULL,
  "updated_at" integer NOT NULL,
  CONSTRAINT "chk_rm_meta_singleton" CHECK("id" = 1)
);

CREATE TABLE "rm_monthly_series" (
  "month_index" integer NOT NULL,
  "month_key" text NOT NULL,
  "currency" text NOT NULL,
  "active_balance" real NOT NULL,
  "idle_capital" real NOT NULL,
  "invested_capital" real NOT NULL,
  "net_contributions" real NOT NULL,
  "paid_interest" real NOT NULL,
  "accrued_interest" real NOT NULL,
  "monthly_run_rate" real NOT NULL,
  "weighted_rate" real NOT NULL,
  CONSTRAINT "rm_monthly_series_pk" PRIMARY KEY("month_index", "currency"),
  CONSTRAINT "fk_rm_monthly_series_currency_fx_rates_currency_fk" FOREIGN KEY ("currency") REFERENCES "fx_rates"("currency")
);

CREATE INDEX "idx_rm_cash_flow_rules_source_ordinal" ON "rm_cash_flow_rules" ("source_ordinal");
CREATE INDEX "idx_rm_cash_flow_rules_target_instrument" ON "rm_cash_flow_rules" ("target_instrument_id");
CREATE INDEX "idx_rm_draft_instruments_source_ordinal" ON "rm_draft_instruments" ("source_ordinal");
CREATE INDEX "idx_rm_draft_instruments_kind_maturity" ON "rm_draft_instruments" ("kind","maturity_date");
CREATE INDEX "idx_rm_draft_instruments_routing_target" ON "rm_draft_instruments" ("routing_target_id");
CREATE INDEX "idx_rm_draft_instruments_maturity_target" ON "rm_draft_instruments" ("maturity_target_id");
CREATE INDEX "idx_rm_draft_instruments_rollover_source" ON "rm_draft_instruments" ("rollover_source_id");
CREATE INDEX "idx_rm_instrument_metrics_status_kind" ON "rm_instrument_metrics" ("status_rank","kind");
CREATE INDEX "idx_rm_maturity_events_date" ON "rm_maturity_events" ("date");
`.trimStart();
