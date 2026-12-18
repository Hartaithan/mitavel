# Proposal

## Why

Today, portfolio statistics and projections are computed synchronously inside React render (`usePortfolioMetrics` running `runPortfolioProjection` + `computePortfolioMetrics` in `useMemo`), while `useIsPortfolioDirty` runs a deep structural comparison on every store update and every draft mutation synchronously serializes both `savedBaseline` and `workingDraft` to disk. Changing `displayCurrency`, manual `fxRates`, or `horizonMonths` re-runs the entire daily accrual loop from scratch (up to 7,306 simulated days). As upcoming screens (`Overview`, `Maturities`, `Draft Controls`, `Tax`/`Inflation`/`Expenses` modes) come online, this architecture causes frame drops on mobile Hermes runtimes, cold-start stalls, and bloated per-feature metric/filter adapters (already visible in the 25-file `src/features/portfolio/` module).

## What Changes

- **Optimize and split `projection-engine` (pure TS, backward-compatible)**:
  - Remove duplicate input/routing validation between `portfolio-validation.ts` and `accrual-engine.ts`, hoist payout-schedule validation out of the daily hot loop, and make monthly snapshot event aggregation single-pass.
  - Export `runNativePortfolioProjection(draft)` (native-currency simulation without FX aggregation) and `PROJECTION_ENGINE_VERSION`, keeping `runPortfolioProjection` as a thin backward-compatible wrapper so all existing tests stay green.
- **Introduce a dedicated disposable SQLite Read Store (`src/database/`)**:
  - Separate Write (`src/store/`) and Read (`src/database/`) layers cleanly with zero imports between them.
  - Use `expo-sqlite` (`openDatabaseAsync`) across iOS, Android, and Web (Vercel / Cloudflare Pages with `COOP: same-origin` + `COEP: credentialless`), behind a `ReadModelRepository` facade and thin async `SqlExecutor` (with in-memory `better-sqlite3` / `node:sqlite` for Jest).
  - Use `drizzle-orm/sqlite-proxy` + `drizzle-kit export` strictly as schema SSOT + typed query builder (zero ORM `relations`, zero `useLiveQuery`, zero Metro/Babel `.sql` plugins, zero `ALTER TABLE` chains - disposable `PRAGMA user_version` rebuild on schema change or corruption).
  - Materialize 6 flat tables (`rm_meta`, `fx_meta`, `fx_rates` with `to_display_multiplier`, `rm_instrument_metrics`, `rm_monthly_series` for `month_index = 0..120`, `rm_maturity_events`) with `PRAGMA foreign_keys = ON` per connection, upsert-only `fx_rates` updates, chunked inserts, `INSTR()` search on `search_text_lower`, `COALESCE(..., 0)`, and deterministic ordering.
- **Add write-time orchestration and TanStack Query read layer (`src/features/read-model/` + `src/providers/`)**:
  - Add `ProjectionCoordinator` outside React with a serialized **latest-wins** queue for both simulation materialization (always 120 months, keyed by `simHash` excluding `horizonMonths`) and FX updates (`fx_rates` + `fx_meta.display_currency` updated atomically).
  - Adopt `@tanstack/react-query` with an explicit offline-first local profile (`networkMode: "always"`, `staleTime: Infinity`, `gcTime: 60_000`, `retry: false`, `refetchOnWindowFocus: false`, `refetchOnReconnect: false`, `refetchOnMount: true`), semantic invalidation keys (`["rm", "sim", ...]` and `["rm", "fx", ...]`), `subscribed: isFocused`, and `placeholderData: keepPreviousData`.
  - Keep interactive `O(1)` / `O(M)` modifiers (`computeHorizonSummaryWithModes` for exact per-month inflation discounting and tax, `applyExpensesOverlay`) in pure runtime helpers over the `<= 120` monthly rows returned by `queryForecastSeries`, and cache `Intl.NumberFormat` instances in `src/i18n/format.ts`.
- **Enhance Write-store (`src/store/`) without breaking Zod migrations or `.backup` recovery**:
  - Precompute and store `isDirty` and `draftStatusById` once on write (`usePortfolioStore`), removing deep structural equality from React selectors.
  - Debounce `workingDraft` persistence with explicit `flush()` on `saveDraftAsBaseline`, `revertDraftToBaseline`, `replacePortfolio`, `resetPortfolio`, and app backgrounding (`AppState` on native; `visibilitychange` + `pagehide` on web).
- **Decompose `src/features/portfolio/` and enforce architecture boundaries**:
  - Remove `usePortfolioMetrics`, `portfolio-metrics.ts`, and `instrument-filters.ts`.
  - Split `src/features/portfolio/` into thin Portfolio list UI (`src/features/portfolio/`), reusable Instrument CRUD form (`src/features/instrument-editor/`), and Force Balance Override (`src/features/balance-override/`, migrated to `runNativePortfolioProjection`).
  - Enforce unidirectional layer boundaries in `eslint.config.js` via `no-restricted-imports`.
- **Explicitly Out of Scope**:
  - Moving `workingDraft`, `savedBaseline`, or `settings` (Write-side) into relational SQLite tables (deferred until multi-portfolio or transaction history requires it).
  - Background thread execution via `react-native-worklets` / Web Worker (optional Phase 4, only if real-device profiling shows need after Phases 1-3).
  - Building new screens (`Overview`, `Maturities`, `Settings` UI) beyond wiring the read-model layer and cleaning up `src/features/portfolio/`.

## Capabilities

### New Capabilities

- `projection-read-model`: Disposable SQLite + Drizzle (`sqlite-proxy`) read store (`src/database/`), `ProjectionCoordinator` latest-wins orchestration, TanStack Query offline-first read hooks (`src/features/read-model/`), runtime horizon/inflation/tax modifiers, `Intl.NumberFormat` caching, `features/portfolio` decomposition, and ESLint architectural import boundaries.

### Modified Capabilities

- `portfolio-store-and-draft-state`: Precomputed write-time `isDirty` and `draftStatusById`, deterministic `simHash` (excluding `horizonMonths`), and debounced `workingDraft` persistence with explicit and lifecycle `flush()`.
- `rollovers-and-cashflows-engine`: Exported `runNativePortfolioProjection` entry point and `PROJECTION_ENGINE_VERSION` constant, plus hot-loop and aggregation performance optimizations preserving full parity with `runPortfolioProjection`.

## Impact

- **Dependencies**: Adds `drizzle-orm`, `@tanstack/react-query` (runtime) and `drizzle-kit`, `better-sqlite3` / `@types/better-sqlite3` (dev, if not using `node:sqlite`) plus Web deployment headers (`vercel.json` / `public/_headers`).
- **New Layers**: Adds `src/database/`, `src/features/read-model/`, `src/features/instrument-editor/`, `src/features/balance-override/`, and `src/providers/query-provider.tsx` + `src/providers/read-model-provider.tsx`.
- **Updated Modules**: Optimizes `src/features/projection-engine/`, updates `src/store/portfolio.ts` and `src/store/utils/`, adds `Intl.NumberFormat` caching in `src/i18n/format.ts`, simplifies `src/features/portfolio/`, adds `no-restricted-imports` rules to `eslint.config.js`, and syncs `docs/architecture.md`, `openspec/config.yaml`, and `AGENTS.md`. Note: active unarchived change `openspec/changes/portfolio-instruments-ui/` will be updated to consume `src/features/read-model/` hooks once `projection-read-model` lands.
