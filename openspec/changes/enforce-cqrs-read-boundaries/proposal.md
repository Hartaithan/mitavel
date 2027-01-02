# Proposal

## Why

SQLite already stores the materialized projection, yet UI screens still merge SQLite rows with the live Zustand working draft, build lookup indexes, sort cash-flow rules, and assemble chart series and geometry during React render. As a result, pointer scrubbing or numeric typing can scale with portfolio size, and fields from mismatched data revisions can combine inside the same card or summary.

## What Changes

- **Strict CQRS Read Boundary**: Establish SQLite as the sole source of domain reads across all implemented screens, including editors, empty states, currency/FX display, and draft-dirty indicators. Components receive ready-to-render view rows, scalars, or query results and emit intent-based commands without depending on re-render cadence, React Compiler, or manual memoization.
- **BREAKING - Narrow Write-Layer Read Contract**: Remove direct synchronous domain snapshot and collection reads from Zustand in UI components (`useWorkingDraft`, `useSavedBaseline`, `useInstruments`, `useCashFlowRules`, `useIsPortfolioDirty`, `useInstrumentDraftStatus`, `useCashFlowDraftStatus`, synchronous currency/FX read hooks). Consumers now read asynchronously through SQLite-backed hooks and explicitly handle pending and unavailable read-store states.
- **Render-Path Purity**: Restrict component rendering to state selection, keyed lookups, simple arithmetic, single-value formatting, and pure `.map` over ready elements in JSX. Move collection indexing, filtering, sorting, sparkline path building, and series/geometry preparation out of components, hooks, selectors, and render-called helpers.
- **Scoped Readiness and Standard TanStack Query Semantics**: Return standard TanStack Query results from read hooks, split readiness into `draft`, `fx`, and `forecast` scopes so partial failures preserve independent actions, pause background tab subscriptions via focus state, bind modal queries to their owning screen above portals, and separate database recovery from single-query retries.
- **Consistent Snapshots and Session-Based Editors**: Publish consistent draft and forecast snapshots for Portfolio, Cash Flows, Overview, and Maturities. Open each editor and balance-override modal with a single session query (preloading both cash-flow direction lists; refreshing only dependent instrument option lists on currency or date change), fetch delete references and balance-override simulations on demand, and validate `expectedRevision` at command execution time.
- **Independent Draft Status Publication and Persistent Storage Warning**: Publish baseline save/revert statuses through SQLite without waiting for or re-running the 120-month simulation. When device persistence fails, retain a shell-level memory-only warning even after the working-draft bar closes.
- **Cross-Restart Projection Reuse**: Reuse compatible materialized projections across launches via the native SQLite file on iOS/Android and an IndexedDB-cached `sql.js` binary snapshot on Web, falling back safely to rebuilding from validated write-layer state when the cache is missing, incompatible, or unavailable.
- **Measured Startup and Render Baselines**: Benchmark hydration, cache validation, simulation, SQL reads, and first-screen preparation separately; eliminate redundant passes and defer preparation for inactive screens and closed modals while preserving input validation and corruption recovery.
- **Out of Scope**:
  - New calculation modes or upcoming roadmap screens (`docs/roadmap.md`), backend sync, event sourcing, or replacing Zustand, SQLite, or TanStack Query.
  - Changing confirmed draft persistence semantics or visual redesign of existing screens.
  - Background threads or Web Workers (deferred; all non-render work executes in the existing JS runtime).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projection-read-model`: Enforce render-boundary data preparation, cross-snapshot consistency, scoped readiness (`draft`, `fx`, `forecast`), cross-restart projection reuse (including Web IndexedDB cache with safe fallback), and active-screen query lifecycle.
- `portfolio-store-and-draft-state`: Narrow React access to write-layer snapshots/collections, add revision-checked commands, and specify SQLite-backed editor sessions, empty-state queries, and parameter-scoped balance-override previews.
- `portfolio-instruments-ui`: Deliver precomputed draft statuses alongside SQLite instrument rows and lock actions on stale cards while preserving filter and search state.
- `cash-flows-ui`: Deliver precomputed draft statuses alongside SQLite cash-flow rule rows while preserving target-warning prominence.
- `draft-controls-ui`: Drive working-draft bar visibility and baseline save/revert updates from confirmed SQLite publication, retain persistent memory-only warnings when device storage is unavailable, and reconcile stale SQLite status caches on restart.
- `currency`: Read display currency, manual FX rates, converters, and money formatters from consistent SQLite snapshots with explicit pending/error handling.
- `onboarding-and-empty-states`: Gate Overview and Maturities empty states on confirmed SQLite draft reads without showing false empty states during loading or read errors.
- `overview-projection-chart`: Synchronize horizon changes, chart series, summary metrics, and graceful error/loading states with unified SQLite snapshot reads and scoped readiness.

## Impact

- **Layers & Modules**: `src/database/`, `src/features/read-model/`, `src/store/`, `src/providers/`, `src/hooks/`, Web IndexedDB cache adapter, `src/features/portfolio/`, `src/features/overview/`, `src/features/maturities/`, `src/features/draft-controls/`, `src/features/app-shell/`, `src/features/instrument-editor/`, `src/features/cash-flow-editor/`, `src/features/balance-override/`, `src/features/form/`, `eslint.config.js`, `scripts/bench-projection-engine.ts`, `docs/architecture.md`, and `docs/code-style.md`.
- **Compatibility**: Only the disposable derived SQLite schema changes (`READ_MODEL_SCHEMA_VERSION` 1 -> 2, isolated on native via a versioned database filename and on Web via a versioned IndexedDB key). Persisted user data schemas, migration backups, projection math, and `en`/`ru` localization remain backward-compatible.
