# projection-read-model Specification

## Purpose

Defines the CQRS disposable SQLite Read Store (`src/database/`), serialized write-time `ProjectionCoordinator`, offline-first TanStack Query read hooks and `O(M)` runtime modifiers (`src/features/read-model/`), cached `Intl.NumberFormat` formatters, portfolio module decomposition, and unidirectional layer boundaries across the application.

## Requirements

### Requirement: Disposable SQLite Read Store Behind ReadModelRepository

The application SHALL maintain a dedicated `src/database/` Read Store separated from `src/store/`, exposing a typed `ReadModelRepository` facade backed by `drizzle-orm/sqlite-proxy` over asynchronous `expo-sqlite` (`openDatabaseAsync`) on iOS and Android and in-memory `sql.js` WASM on Web.

#### Scenario: Cold start with matching simulation hash and engine version

- **WHEN** the application initializes `src/database/` and `rm_meta` matches both the current `simHash` and `PROJECTION_ENGINE_VERSION`
- **THEN** `fx_rates` and `fx_meta` are synchronized from `useSettingsStore`
- **AND** `runNativePortfolioProjection` is NOT executed
- **AND** read-model status transitions to `"ready"` so screens read precomputed rows directly from SQLite.

#### Scenario: Schema version mismatch or recoverable read-store corruption

- **WHEN** `PRAGMA user_version` does not match `READ_MODEL_SCHEMA_VERSION` during initialization
- **THEN** `lifecycle.ts` drops all `rm_*` tables, then `fx_meta` and `fx_rates` (reverse foreign-key order), recreates all 6 tables from the generated DDL inside one exclusive transaction, and returns `needsRebuild: true` so `ProjectionCoordinator` populates `fx_rates`, `fx_meta`, and `rm_*`.
- **WHEN** a read-model query fails at runtime due to recoverable database/schema corruption
- **THEN** `QueryCache.onError` (or the read-model query wrapper) invokes `coordinator.recoverFromCorruption()`, which runs through the serialized latest-wins queue (`readModelStatus = "hydrating"` -> recreate schema -> upsert `fx_rates` + `fx_meta` -> materialize `rm_*` -> `readModelStatus = "ready"` -> invalidate `rmKeys.all`) without losing any user data in `src/store/`
- **AND** only if a second consecutive failure occurs does `readModelStatus` transition to `"error"`.

#### Scenario: Foreign key integrity on every connection

- **WHEN** any `SqlExecutor` connection is opened (on Expo native, Expo web, or in-memory Jest)
- **THEN** `PRAGMA foreign_keys = ON` is executed on that connection
- **AND** all `rm_*` tables reference `fx_rates(currency)` so no instrument or series row can ever be silently dropped by `INNER JOIN fx_rates`.

### Requirement: Materialized Native Read Models and Atomic FX Multipliers

The read store SHALL materialize native-currency simulation outputs for a fixed 120-month horizon (`month_index = 0` for `openingSnapshot`, `1..120` for monthly snapshots) and store precomputed `to_display_multiplier` values in `fx_rates` alongside `fx_meta.display_currency`.

#### Scenario: Horizon switch without re-running the simulation engine

- **WHEN** the user switches the forecast horizon (e.g. `1Y` / `12` months, `3Y` / `36` months, `5Y` / `60` months, `10Y` / `120` months)
- **THEN** `simHash` does not change and `runNativePortfolioProjection` is NOT invoked
- **AND** `queryForecastSeries` returns the aggregated monthly rows for `month_index BETWEEN 1 AND :months` including `weighted_rate_display`.

#### Scenario: FX rate or display currency change without re-running simulation or violating foreign keys

- **WHEN** the user updates a manual FX rate or switches `displayCurrency`
- **THEN** `ProjectionCoordinator` enqueues an atomic exclusive transaction that upserts `fx_rates` via `ON CONFLICT(currency) DO UPDATE` (never `DELETE + INSERT`) and updates `fx_meta.display_currency`
- **AND** `to_display_multiplier` equals exactly `1` for `displayCurrency`
- **AND** `runNativePortfolioProjection` is NOT invoked
- **AND** every FX-dependent query returns `{ displayCurrency, ... }` read from the same database snapshot so UI currency symbols and amounts update atomically without transient mismatches.

#### Scenario: Chunked writes and continuous monthly series invariant

- **WHEN** `materializeProjection` writes materialized rows into `rm_instrument_metrics`, `rm_monthly_series`, and `rm_maturity_events`
- **THEN** batch inserts execute in chunks of at most 50 rows inside one exclusive transaction (preventing `SQLITE_MAX_VARIABLE_NUMBER` errors)
- **AND** `rm_monthly_series` contains contiguous rows for `month_index = 0..120` for active currencies with `weighted_rate` weighted strictly by `active_balance`
- **AND** `rm_instrument_metrics.sparkline_points_json` is computed over a fixed 18-month window independent of `workingDraft.horizonMonths`.

### Requirement: Deterministic SQL Search, Filtering, and Sorting

The read store SHALL execute Portfolio filtering, search, sorting, and filter badge counts in SQLite via typed Drizzle queries.

#### Scenario: Substring search containing SQL wildcard characters and currency codes

- **WHEN** the user searches for `"18%"`, `"_test"`, or `"usd"`
- **THEN** `queryPortfolioInstruments` matches against `search_text_lower` (`${name} ${currency}` normalized with `.toLowerCase().trim()`) using `INSTR(search_text_lower, :searchLower) > 0`
- **AND** wildcard characters `%` and `_` are matched literally
- **AND** instruments matching by currency code are included even if the currency is absent from `name`.

#### Scenario: Empty portfolio aggregates and deterministic tie-breaking

- **WHEN** the portfolio has zero instruments
- **THEN** `queryPortfolioSummary` anchors on `fx_meta` (`FROM fx_meta LEFT JOIN rm_monthly_series ... LEFT JOIN fx_rates ...`) and returns non-null `displayCurrency` alongside `0` aggregates via `COALESCE(..., 0)`
- **AND** `queryForecastSeries` returns `{ displayCurrency, rows: [] }` (empty array, because `GROUP BY` over zero rows emits no rows), and `computeHorizonSummaryWithModes([])` returns `0` for all summary metrics.
- **WHEN** multiple instruments share the same `status_rank` and `opening_balance_display`
- **THEN** `queryPortfolioInstruments` orders deterministically by `status_rank ASC, opening_balance_display DESC, name_lower ASC, instrument_id ASC`.

#### Scenario: Upcoming maturity events query with FX conversion

- **WHEN** `queryMaturityEvents` is invoked with an optional `upToDate` bound
- **THEN** it filters `rm_maturity_events` where `date <= :upToDate` (when provided), orders by `date ASC, id ASC`, converts `principal_native` and `monthly_income_delta_native` using `fx_rates.to_display_multiplier`, and returns `{ displayCurrency, rows }` from the same database snapshot.

### Requirement: Serialized Latest-Wins Coordinator and TanStack Query Offline-First Caching

`ProjectionCoordinator` SHALL serialize all simulation materializations and FX upserts outside React render, and UI read hooks SHALL use `@tanstack/react-query` configured for offline-first local SQLite reads.

#### Scenario: Rapid consecutive edits under latest-wins queue

- **WHEN** multiple `workingDraft` or `settings` mutations occur while a database write is already in progress
- **THEN** at most one write executes at a time and newer mutations mark the queue pending so one final pass runs after the active write finishes
- **AND** an earlier stale calculation can never overwrite newer materialized rows in SQLite.

#### Scenario: Offline-first TanStack Query invalidation and inactive tabs

- **WHEN** the device is offline or in airplane mode
- **THEN** all read-model queries succeed immediately because `QueryClient` enforces `networkMode: "always"`, `staleTime: Infinity`, `retry: false`, `refetchOnWindowFocus: false`, `refetchOnReconnect: false`, and `refetchOnMount: true`.
- **WHEN** `fxRates` or `displayCurrency` changes
- **THEN** `ProjectionCoordinator` invalidates only `["rm", "fx"]` so FX-independent queries under `["rm", "sim"]` (such as `filterCounts`) are not re-executed
- **AND** unfocused tabs in Expo Router (`subscribed: isFocused`) do not execute SQLite queries until focused.

### Requirement: Exact Runtime Modifiers and Cached Formatting

Interactive calculation modes (inflation, tax, expenses overlay) SHALL run as pure `O(1)` / `O(M)` runtime functions over precomputed read-model series, and `src/i18n/format.ts` SHALL cache `Intl.NumberFormat` instances.

#### Scenario: Per-month inflation discounting over forecast series

- **WHEN** the user enables official or personal inflation or after-tax mode for a chosen horizon window
- **THEN** `computeHorizonSummaryWithModes` computes period totals and discounted real values in a single pass over the `<= 120` rows returned by `queryForecastSeries` (`nominal / (1 + inflationRate)^(m / 12)`)
- **AND** accepts aggregated annual `paid_interest` to support progressive or threshold-based tax rules without breaking its signature.

### Requirement: Unidirectional Layer Boundaries and Portfolio Decomposition

The repository SHALL maintain documented unidirectional CQRS import boundaries across layers and separate `src/features/portfolio/` into thin list UI, `src/features/instrument-editor/`, and `src/features/balance-override/`.

#### Scenario: Documented CQRS layer boundaries

- **WHEN** modules are authored or reviewed across `src/`
- **THEN** `src/store/**` does not import `src/database/**`, `drizzle-orm`, or `@tanstack/react-query`
- **AND** `src/database/**` does not import `react`, `react-native`, `zustand`, `@tanstack/react-query`, `src/store/**`, or `src/features/read-model/**`
- **AND** `drizzle-orm` and root `expo-sqlite` remain restricted to `src/database/**`
- **AND** `src/providers/**` may import `@/database/repository` and `@/features/read-model/*` but not `drizzle-orm` or `expo-sqlite`
- **AND** `src/app/**`, `src/components/**`, and `src/features/**` (except `projection-engine`, `read-model`, and `balance-override`) do not import runtime `src/database/**` modules, `runPortfolioProjection`, or `runNativePortfolioProjection` (with `src/features/balance-override/` using only `runNativePortfolioProjection`, and type-only `@/database/models/*` imports permitted where needed).
