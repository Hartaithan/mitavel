## MODIFIED Requirements

### Requirement: Disposable SQLite Read Store Behind ReadModelRepository

The application SHALL use local SQLite behind `ReadModelRepository` as the sole source of domain reads for UI components and forms, preserving Drizzle `sqlite-proxy`, asynchronous `expo-sqlite` on iOS and Android, and in-memory `sql.js` WASM on Web. Query results may be cached, but UI components SHALL NOT read write-layer state directly to populate domain views.

#### Scenario: Cold start with matching simulation hash and engine version

- **WHEN** schema version, `simHash`, engine version, and computed horizon window match on startup
- **THEN** draft state, draft statuses, horizon, `fx_rates`, and `fx_meta` are reconciled before opening dependent reads
- **AND** `runNativePortfolioProjection` is NOT executed, forecast readiness becomes `ready`, and screens read from SQLite

#### Scenario: Schema version mismatch or recoverable read-store corruption

- **WHEN** `PRAGMA user_version` does not match `READ_MODEL_SCHEMA_VERSION` during initialization
- **THEN** only derived tables are dropped in reverse foreign-key order (including `rm_*`, then `fx_meta` and `fx_rates`) and recreated from DDL inside one exclusive transaction returning `needsRebuild: true`
- **WHEN** a read-model query encounters recoverable database or schema corruption
- **THEN** the coordinator runs a single serialized recovery rebuild, transitions affected reads to hydrating, recreates the schema, restores FX, current draft, and projection, restores readiness, and invalidates dependent queries without losing write-layer user data
- **AND** only a second consecutive recovery failure transitions affected reads to `error`

#### Scenario: Foreign key integrity on every connection

- **WHEN** any `SqlExecutor` connection opens on iOS, Android, Web, or Jest
- **THEN** `PRAGMA foreign_keys = ON` is enabled, every derived currency column references `fx_rates(currency)` so FX joins never drop rows
- **AND** cash-flow rules referencing a deleted target instrument remain valid

#### Scenario: Database unavailable from startup

- **WHEN** opening SQLite fails during startup
- **THEN** shell navigation, localized error feedback, and retry remain available while domain actions stay disabled without synthesizing empty states or reading write-layer fallbacks
- **AND** after recovery succeeds, queries read the latest confirmed write state without repeating commands

## ADDED Requirements

### Requirement: Cross-Restart SQLite Projection Reuse

The application SHALL reuse compatible materialized SQLite projections across restarts on iOS and Android and across page reloads on Web (storing a recoverable `sql.js` snapshot in IndexedDB). Write storage SHALL remain the sole authority for portfolio and settings state and a cached snapshot SHALL NEVER alter or override it.

#### Scenario: Restart with unchanged inputs

- **WHEN** the application reopens a native SQLite file or Web IndexedDB snapshot matching schema version, engine version, horizon window, and `simHash`
- **THEN** after reconciling draft and FX metadata, identical results are served with zero simulation runs, zero schema rebuilds, and zero snapshot exports

#### Scenario: Changes outside simulation inputs

- **WHEN** horizon, baseline statuses, display currency, or manual FX rates changed since the snapshot was stored
- **THEN** the application reconciles those values against current write state before exposing reads and reuses the materialized projection
- **AND** full database export is not required for these non-simulation changes

#### Scenario: Missing, stale, or corrupted snapshot

- **WHEN** the cache is absent, unreadable, incompatible, or written by another tab for a different portfolio
- **THEN** incompatible snapshot data is never exposed, the projection rebuilds from validated write state, and the cache is replaced after successful publication when IndexedDB is available
- **AND** a cached snapshot never restores a reset portfolio or overwrites persisted draft data

#### Scenario: Unavailable IndexedDB or interrupted cache write

- **WHEN** the browser blocks IndexedDB, exhausts quota, or interrupts a snapshot write
- **THEN** the application continues using in-memory SQLite, portfolio edits are never rolled back, and partial snapshots are rejected on subsequent startup
- **AND** if SQLite itself is unavailable, standard read-store error handling applies

### Requirement: Active-Screen Subscriptions and Scoped Error Recovery

The application SHALL restrict automatic cache subscriptions to active screens, distinguish read-store readiness failures from single-query errors, and serve fresh cached results without refetching when returning to a screen.

#### Scenario: Updates while a tab is hidden

- **WHEN** a mounted background tab's data becomes stale
- **THEN** the hidden tab neither triggers a query nor re-renders from query cache updates
- **AND** an active consumer of the same query key may refresh the shared cache
- **WHEN** the user returns to that tab
- **THEN** the tab renders the fresh cached value immediately or refetches if the entry is stale or missing

#### Scenario: Scoped read-store unavailability

- **WHEN** a read scope (`draft`, `fx`, or `forecast`) is not yet ready or its recovery fails
- **THEN** dependent queries do not execute, pending transitions to explicit error on failure, and unaffected scopes remain usable
- **AND** retrying restores the source scope and resumes dependent reads without re-sending write commands

#### Scenario: Single-query error while read store is available

- **WHEN** a single query fails with an error that does not require SQLite recovery
- **THEN** the user can retry only that query without reopening SQLite
- **AND** the last valid result for the same query key remains visible with an error banner and locked dependent actions
- **AND** when no valid result exists for that key, error UI is shown without substituting data from another entity or filter

#### Scenario: Partial forecast failure

- **WHEN** current `draft` and `fx` snapshots are published while numeric projection is unavailable
- **THEN** cash-flow rules, editors by ID, creation, draft controls, currency settings, and upcoming-maturity checks remain functional
- **AND** summary, instrument metrics, and Overview chart surface forecast status without treating failure as an empty portfolio

#### Scenario: Stale completion from a previous database generation

- **WHEN** SQLite reopens or recreates its schema and an in-flight query from the prior generation resolves or rejects after a newer generation starts
- **THEN** the stale completion never updates the new cache, never seeds an editor, and never triggers recovery on the healthy database
- **AND** this holds even if entity IDs and revision numbers match across generations

### Requirement: Render-Boundary Ready Data

The read layer SHALL deliver ready-to-render data so components perform only state selection, keyed lookups, simple arithmetic, single-value formatting, and pure `.map` rendering in JSX, with zero collection preparation inside components, hooks, selectors, or render-called helpers.

#### Scenario: Re-rendering a list without query changes

- **WHEN** a parent re-renders a screen with unchanged query data and parameters
- **THEN** zero additional SQL queries, simulations, data-preparation loops, index builds, sorts, or FX-table validations execute
- **AND** row and SVG element `.map` callbacks pass ready props and keys without searching, filtering, grouping, or deriving props inline
- **AND** individual cards trigger zero per-card database queries

#### Scenario: Memoization dependency detected

- **WHEN** keeping render-path work out of re-renders would require caching derived collection work inside a component, hook, or selector
- **THEN** that preparation is moved outside the render boundary and verified without relying on compiler optimizations
- **AND** any exception requires explicit prior review documenting location, rationale, measured cost, and verification criteria

### Requirement: Snapshot-Consistent Portfolio Reads

Every portfolio read SHALL return fields from a single consistent version of draft data, related entities, amounts, and FX rates; during refresh, a prior consistent snapshot may remain visible with its own context while dependent actions stay locked.

#### Scenario: Active filter hides a rollover source

- **WHEN** search or filtering retains a planned term deposit while excluding its rollover source instrument
- **THEN** the planned card retains its rollover source metadata and eligible actions, while summary, counts, and cash-flow rules remain independent of the filter
- **AND** orphaned cash-flow rules remain visible with target warnings even after the last instrument is deleted

#### Scenario: Out-of-order completion after edit or FX change

- **WHEN** an instrument, filter, or FX rate (with unchanged display currency code) changes mid-read and the older query finishes last
- **THEN** the stale response neither replaces the newer result nor merges old fields with newer labels, statuses, or rates
- **AND** a deleted entity cannot be opened or modified from a stale row
- **AND** waiting for a fresh result is never presented as no matches, an empty portfolio, or zero balance

#### Scenario: Localized cash-flow rule ordering

- **WHEN** application locale switches between `en` and `ru`
- **THEN** formatted labels, localized label sorting, and target warnings update while preserving cadence, direction, and ID tie-breaker priorities
- **AND** numeric projection and baseline state are not recomputed

### Requirement: Decoupled Forecast Series, Chart Geometry, and Scrub Cursor

Overview SHALL separate series preparation, chart geometry computation, and active cursor selection so scrub cost is `O(1)` and independent of horizon length, instrument count, and same-month maturity count.

#### Scenario: Scrubbing across projection points

- **WHEN** the user moves across points via touch, mouse, keyboard, or assistive controls
- **THEN** coordinates, comparison values, maturity context, and accessible descriptions are read by index with zero SQL queries, series rebuilds, event loops, or geometry recalculations
- **AND** resizing chart width updates geometry and visible labels without re-reading SQLite or rebuilding series

#### Scenario: Rapid consecutive chart resizes

- **WHEN** chart width changes repeatedly before geometry preparation finishes for an unchanged series
- **THEN** final geometry reflects the latest width and preserves the selected scrub point
- **AND** intermediate resize results are not retained in cache after updates settle

#### Scenario: Switching metric, basis, or horizon

- **WHEN** the user switches horizon, `Capital` / `Monthly` metric, or `Accrued` / `Paid` basis
- **THEN** chart, summary, and period remain synchronized (`Capital` covers months `0..N`, `Monthly` covers `1..N`), metric/basis switches trigger zero SQLite reads, and none trigger simulation or alter anchor-date KPIs
- **AND** maturity-event failure alone preserves core KPIs, chart curves, and `idleCapital > 0` urgency

### Requirement: Bounded Startup Work

Startup SHALL preserve user-data validation and recovery, execute shared preparation once per unchanged input, and defer queries and view preparation for inactive tabs and closed modals until opened.

#### Scenario: Reopening with a valid local projection

- **WHEN** persisted data, schema version, engine version, and horizon window match the stored projection
- **THEN** after validation and metadata reconciliation, zero simulation runs and zero table rebuilds execute
- **AND** the initial screen builds zero editor option lists, balance-override previews, or inactive-tab view models

#### Scenario: Cold start without a cached projection

- **WHEN** no compatible local projection exists and inputs remain unchanged
- **THEN** exactly one simulation and one materialization execute regardless of subscriber count
- **AND** mounting a second consumer of an already-ready query reuses the prepared result without duplicating preparation
- **AND** before data is ready, the application distinguishes confirmed emptiness, loading, and failure
