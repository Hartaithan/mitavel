# Design - Projection SQLite Read Model & CQRS Refactor

## 1. Architecture Overview (Unidirectional CQRS)

Mitavel separates **Write-side state** (`src/store/`) from **Read-side materialized analytics** (`src/database/`), coordinated by a thin orchestration layer (`src/features/read-model/`) while keeping `src/features/projection-engine/` 100% pure TypeScript.

```mermaid
flowchart TD
    UI["UI (src/app, src/features/portfolio, overview, maturities)"]
    RM["Orchestration & Query Hooks (src/features/read-model)"]
    STORE["Write Layer / Source of Truth (src/store)"]
    DB["Disposable Read Store / SQLite + Drizzle (src/database)"]
    ENG["Pure Simulation Core (src/features/projection-engine)"]

    UI -->|"mutations, settings, isDirty, draftStatusById"| STORE
    UI -->|"TanStack Query hooks + O(M) modifiers"| RM
    RM -->|"subscribe to workingDraft / settings"| STORE
    RM -->|"runNativePortfolioProjection(120m)"| ENG
    RM -->|"ReadModelRepository facade"| DB
    DB -.->|"import type only"| ENG
    STORE -.->|"import type only"| ENG
```

### Core Architectural Decisions

1. **Unified async `expo-sqlite` across iOS, Android, and Web (with Safari Private Mode fallback)**: Web hosting on Vercel configures `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` (required because Safari ignores `credentialless`). Phase 0 Go/No-Go confirmed full PASS in Chrome, Firefox, and Safari normal mode; Safari Private Mode blocks OPFS (`AccessHandlePoolVFS.create` throws), so platform-split `open-repository.{ts,native.ts,web.ts}` catches web `expo-sqlite` init failure in `open-repository.web.ts` and lazily loads `sql.js` WASM `SqlExecutor` (`src/database/executor/sql-js.web.ts`) behind `createSqliteReadModelRepository()` - contributing 0 bytes to native bundles while keeping 100% unified Drizzle queries and zero changes to `store`, `read-model`, or UI.
2. **Drizzle strictly as schema SSOT + typed query builder**: Uses `drizzle-orm/sqlite-proxy` (100% async, avoiding `openDatabaseSync` timeouts on Web `wa-sqlite`) and `drizzle-kit export` -> `src/database/schema/generated-ddl.ts` via `npm run db:gen` (zero `relations`, zero `useLiveQuery`, zero Metro/Babel `.sql` plugins).
3. **Disposable Read Store without `ALTER TABLE` chains**: `src/database/` holds only derived views and FX mirrors. On `PRAGMA user_version !== READ_MODEL_SCHEMA_VERSION`, `lifecycle.ts` drops all `rm_*` tables, then `fx_meta` and `fx_rates` (reverse FK order), recreates all 6 tables from `READ_MODEL_SCHEMA_SQL`, and returns `needsRebuild: true`. For runtime read errors, `QueryCache.onError` (or the read-model query wrapper) triggers `coordinator.recoverFromCorruption()`, which runs a 1-shot drop + recreate + `fx_rates`/`rm_*` rebuild inside the serialized latest-wins queue (`readModelStatus`: `"hydrating"` -> `"ready"`, or `"error"` on a second consecutive failure).
4. **Two-stage projection split**:
   - **Stage 1 (Write-path, heavy)**: `runNativePortfolioProjection` runs for a fixed `120` months on `(instruments, cashFlowRules, calculationAnchorDate)` changes (`simHash` excludes `horizonMonths`).
   - **Stage 2 (Instant)**: FX changes upsert `fx_rates.to_display_multiplier` + `fx_meta.display_currency` (0 engine calls); horizon switches (`1Y / 3Y / 5Y / 10Y`) slice `rm_monthly_series` via SQL; interactive modes (`After-Tax`, `Inflation`, `Expenses`) run in `< 0.05 ms` pure JS over the returned `<= 120` rows.
5. **TanStack Query offline-first local profile**: `QueryClient` uses `networkMode: "always"`, `staleTime: Infinity`, `gcTime: 60_000` (`0` in Jest), `retry: false`, `refetchOnWindowFocus: false`, `refetchOnReconnect: false`, `refetchOnMount: true`, semantic keys (`rmKeys.all`, `rmKeys.sim.*`, `rmKeys.fx.*`), `subscribed: isFocused`, and `placeholderData: keepPreviousData`.

---

## 2. Database Schema (`src/database/schema/tables.ts`)

6 flat tables (`PRAGMA foreign_keys = ON` executed on every connection open in `src/database/executor/`):

1. **`rm_meta`**: `id INTEGER PRIMARY KEY CHECK (id = 1)`, `engine_version INTEGER NOT NULL`, `sim_hash TEXT NOT NULL`, `max_computed_months INTEGER NOT NULL`, `anchor_date TEXT NOT NULL`, `updated_at INTEGER NOT NULL`.
2. **`fx_meta`**: `id INTEGER PRIMARY KEY CHECK (id = 1)`, `display_currency TEXT NOT NULL`. Updated atomically with `fx_rates`; read alongside FX queries so UI currency symbols and numbers never desync during `keepPreviousData`.
3. **`fx_rates`**: `currency TEXT PRIMARY KEY`, `to_display_multiplier REAL NOT NULL CHECK (to_display_multiplier > 0)`. Always `1` for `displayCurrency` (`x * 1 === x` in IEEE-754). Updated strictly via `ON CONFLICT(currency) DO UPDATE` (never `DELETE + INSERT`).
4. **`rm_instrument_metrics`**: `instrument_id TEXT PRIMARY KEY`, `name`, `name_lower` (`.toLowerCase().trim()`), `search_text_lower` (`${name} ${currency}`.toLowerCase().trim() for `INSTR()`), `kind` (`$type<InstrumentKind>()`), `status` (`$type<InstrumentLifecycleStatus>()`), `status_rank` (`0=active, 1=planned, 2=matured`), `currency REFERENCES fx_rates(currency)`, `annual_rate`, `opening_balance_native`, `monthly_yield_native`, `sparkline_points_json` (`{ mode: "json" }.$type<readonly SparklinePoint[]>()`, fixed 18-month window), `sparkline_trend` (`$type<SparklineTrend>()`), `maturity_date`, `start_date`. Index: `(status_rank, kind)`.
5. **`rm_monthly_series`**: `month_index` (`0` = `openingSnapshot`, `1..120` = contiguous monthly snapshots), `month_key` (`YYYY-MM`), `currency REFERENCES fx_rates(currency)`, `active_balance`, `idle_capital`, `invested_capital`, `net_contributions`, `paid_interest`, `accrued_interest`, `monthly_run_rate`, `weighted_rate` (weighted strictly by `active_balance`). PK: `(month_index, currency)`.
6. **`rm_maturity_events`**: `id INTEGER PRIMARY KEY` (no `AUTOINCREMENT`), `date`, `month_index`, `instrument_id`, `instrument_name`, `currency REFERENCES fx_rates(currency)`, `action_kind` (`$type<MaturityOutcome>()`, storing `rollover | transfer | withdraw | withdraw_fallback`), `principal_native`, `monthly_income_delta_native` (`withdraw` / `withdraw_fallback`: `-old_yield`; `transfer` / `rollover`: `target_yield - old_yield`, valid because engine forbids cross-currency maturity transfers), `target_instrument_id`. Index: `(date)`.

### `sqlite-proxy`, Empty-Portfolio & Transaction Guardrails

- **Positional raw rows (`drizzle-orm` v1 `SqliteProxyExecutors`)**: `drizzle-orm/sqlite-proxy` v1 accepts `{ run, get, all }` executors where `all`/`get` return positional `unknown[][]` / `unknown[] | undefined`. `src/database/executor/better-sqlite3.ts` uses `stmt.raw(true).all(...)` / `.get(...)`; `src/database/executor/expo-sqlite.ts` uses `stmt.executeForRawResultAsync(...)`; `src/database/executor/sql-js.web.ts` uses `stmt.get()` (all verified by `parity.test.ts`).
- **Empty-portfolio snapshot safety**: `queryPortfolioSummary` anchors on `FROM fx_meta fm LEFT JOIN rm_monthly_series s ON s.month_index = 0 LEFT JOIN fx_rates fx ON fx.currency = s.currency` so `displayCurrency` is never `NULL` on an empty portfolio and reads atomically in one SQLite snapshot. `queryForecastSeries` (`GROUP BY s.month_index, s.month_key`) returns `{ displayCurrency, rows: [] }` on an empty portfolio, and `computeHorizonSummaryWithModes([])` returns zeroed totals.
- **Exclusive transactions without deadlock**: Never call `db.transaction()` through `sqlite-proxy` or call outer `db` inside a transaction. All writes run inside `executor.withExclusiveTransactionAsync(async (txn) => { const txDb = createDrizzleDb(txn); ... })`. Across iOS, Android, and Web, `expo-sqlite.ts` wraps the single opened `db` connection (where `PRAGMA foreign_keys = ON` is executed on open) in a `PromiseMutex` and runs `db.withTransactionAsync` inside it using a non-locking `txn` executor whose nested `withExclusiveTransactionAsync` rejects, guaranteeing both deadlock-free serialization and `PRAGMA foreign_keys = ON` inside native and web transactions. Every `prepareAsync` / `executeForRawResultAsync` call finalizes its statement in `finally`. The Jest `better-sqlite3` executor wraps async transactions with `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK` + promise-mutex and likewise rejects nested `withExclusiveTransactionAsync`.
- **Chunked inserts**: `materialize-projection.ts` inserts rows in chunks of 50 to stay well under `SQLITE_MAX_VARIABLE_NUMBER` (999).

---

## 3. Target Module & File Structure (No Barrel `index.ts`, `models/*.ts` for Types)

```text
src/
+-- providers/
|   +-- root.tsx                           # composes all app providers
|   +-- query-provider.tsx                 # TanStack QueryClientProvider wired to singleton getQueryClient()
|   +-- read-model-provider.tsx            # opens ReadModelRepository, starts ProjectionCoordinator, registers QueryCache callbacks
+-- hooks/
|   +-- use-persistence-flush.ts           # AppState / visibilitychange + pagehide persistence flush hook
+-- store/                                 # Write layer (Zustand + Zod + sync-storage; zero database/Drizzle imports)
|   +-- portfolio.ts                       # savedBaseline, workingDraft, isDirty, draftStatusById, debounced save + flush()
|   +-- settings.ts                        # locale, displayCurrency, fxRates
|   +-- utils/
|       +-- snapshot-equality.ts           # write-time isDirty & draftStatusById computation
|       +-- snapshot-hash.ts               # deterministic simHash excluding horizonMonths
+-- database/                              # Read layer (SQLite + Drizzle; zero React/Zustand/TanStack imports)
|   +-- repository.ts                      # createSqliteReadModelRepository() & openReadModelRepository re-export
|   +-- open-repository.ts                 # platform-split opener base module
|   +-- open-repository.native.ts          # native opener (expo-sqlite only, 0 bytes sql.js)
|   +-- open-repository.web.ts             # web opener (expo-sqlite -> lazy sql-js.web.ts fallback)
|   +-- models/
|   |   +-- sql-executor.ts                # SqlExecutor, SqlQueryExecutor, SqlTransactionExecutor
|   |   +-- repository.ts                  # ReadModelRepository interface & query return types
|   +-- executor/
|   |   +-- expo-sqlite.ts                 # openDatabaseAsync + PRAGMA foreign_keys = ON
|   |   +-- sql-js.web.ts                  # lazy sql.js WASM SqlExecutor (Safari Private Mode fallback)
|   |   +-- better-sqlite3.ts              # Jest in-memory adapter (stmt.raw(true) + mutex)
|   +-- client.ts                          # createDrizzleDb(executor) via drizzle-orm/sqlite-proxy
|   +-- schema/
|   |   +-- tables.ts                      # 6 Drizzle sqliteTable definitions
|   |   +-- generated-ddl.ts               # generated via npm run db:gen (drizzle-kit export)
|   +-- lifecycle.ts                       # PRAGMA user_version, reverse-FK drop, 1-shot auto-recovery
|   +-- writers/
|   |   +-- materialize-projection.ts      # NativeProjectionResult -> chunked inserts (50/chunk)
|   |   +-- upsert-fx-rates.ts             # .onConflictDoUpdate() for fx_rates + fx_meta
|   +-- queries/
|   |   +-- meta.ts
|   |   +-- portfolio-summary.ts           # month_index = 0 + fx_meta.display_currency
|   |   +-- portfolio-instruments.ts       # INSTR(search_text_lower), deterministic ORDER BY + displayCurrency
|   |   +-- filter-counts.ts               # GROUP BY without FX
|   |   +-- forecast-series.ts             # month_index 1..N + weighted_rate_display + displayCurrency
|   |   +-- maturity-events.ts             # maturity events + displayCurrency
|   +-- parity.test.ts                     # runPortfolioProjection vs Drizzle queries parity suite
+-- features/
|   +-- projection-engine/                 # pure TS core + runNativePortfolioProjection + PROJECTION_ENGINE_VERSION
|   +-- read-model/                        # sole orchestrator bridging store, engine, database, and UI
|   |   +-- constants/
|   |   |   +-- query-keys.ts              # RM_ROOT_KEY, rmKeys.all, rmKeys.sim.*, rmKeys.fx.*, normalizePortfolioInstrumentsParams
|   |   +-- coordinator/
|   |   |   +-- pass-queue.ts              # serialized latest-wins queue (priority: recover > init > update)
|   |   |   +-- recovery-guard.ts          # 1-shot consecutive-failure recovery guard
|   |   |   +-- projection-sync.ts         # cold-start, recovery, and incremental fx/sim sync passes
|   |   |   +-- projection-coordinator.ts  # thin ProjectionCoordinator facade & store subscriptions
|   |   |   +-- query-client.ts            # offline-first singleton getQueryClient(), createAppQueryClient(), safe callback registration
|   |   +-- hooks/                         # use-read-model-context, use-read-model-query, use-read-model-status, use-portfolio-summary,
|   |   |                                  # use-portfolio-instruments, use-filter-counts, use-forecast-series, use-maturity-events
|   |   +-- models/
|   |   |   +-- coordinator.ts             # ProjectionCoordinator, ProjectionCoordinatorOptions, RunProjectionFn
|   |   |   +-- modifiers.ts               # HorizonSummary*, ExpensesOverlay*, ComputeAnnualTaxFn
|   |   |   +-- status.ts                  # ReadModelStatus, ReadModelMetrics, ReadModelStatusState
|   |   +-- modifiers/
|   |   |   +-- inflation.ts               # shared inflation validation and compounding/discounting helpers
|   |   |   +-- horizon-summary.ts         # single-pass O(M) totals, per-month inflation discounting, tax hook
|   |   |   +-- expenses-overlay.ts        # coverage %, surplus/shortfall, crossover
|   |   +-- store/
|   |       +-- status-store.ts            # readModelStatus ('hydrating' | 'ready' | 'error') + typed metrics recorders
|   +-- portfolio/                         # thin Portfolio list UI (~6-7 files)
|   +-- instrument-editor/                 # extracted Instrument CRUD form & cross-validation (shared by Portfolio & Maturities)
|   +-- balance-override/                  # extracted Force Balance Override (uses runNativePortfolioProjection)
+-- i18n/format.ts                         # adds Intl.NumberFormat instance cache
```

---

## 4. ESLint Import Boundaries (`eslint.config.js`)

- `src/features/projection-engine/**`: forbids `react`, `zustand`, `expo-sqlite`, `drizzle-orm`, `@tanstack/react-query`, `@/store/*`, `@/database/*`, `@/features/read-model/*`.
- `src/store/**`: forbids root `expo-sqlite` (allows `expo-sqlite/kv-store` only in `src/store/storage/`), `drizzle-orm`, `@tanstack/react-query`, `@/database/*`, `@/features/read-model/*`.
- `src/database/**`: forbids `react`, `react-native`, `zustand`, `@tanstack/react-query`, `@/store/*`, `@/features/read-model/*`, `@/app/*`.
- `src/providers/**`: allows `@/database/repository` and `@/features/read-model/*`; forbids `drizzle-orm`, `expo-sqlite`, and internal `@/database/*` files.
- `src/features/read-model/**`: forbids `drizzle-orm`, `expo-sqlite`, and internal `@/database/*` files other than `@/database/repository` and `@/database/models/*`.
- `src/app/**`, `src/components/**`, and `src/features/**` (except `projection-engine`, `read-model`, and `balance-override`): forbids `@/database/*`, `drizzle-orm`, `expo-sqlite`, `runPortfolioProjection`, and `runNativePortfolioProjection` (`src/features/balance-override/` is permitted to import only `runNativePortfolioProjection`).
