# Mitavel - Architecture

> [!NOTE]
> This document describes the technical stack, layer boundaries, and normative CQRS rules for Mitavel. See [product.md](./product.md) for product domain concepts, [roadmap.md](./roadmap.md) for delivery sequence, and [code-style.md](./code-style.md) for implementation style rules.

## 1. Platform & Runtime Targets

- **Framework**: Expo (React Native + Expo Router) targeting **iOS, Android, and Web** from a single codebase.
- **Routing & Language**: `src/app/` file-based routing with typed routes (`(tabs)/` primary destinations + `+not-found`), strict TypeScript (`strict: true`), and React Compiler (`experiments.reactCompiler: true`).
- **Web Output Mode**: Local-first client-side web output (`single` SPA) running without SSR hydration mismatches, using `window.localStorage` for the write layer and `sql.js` WASM for the disposable read store (target: hydrated from a versioned `Uint8Array` snapshot in IndexedDB with safe in-memory fallback).
- **Provider & Portal Topology (`src/app/_layout.tsx`, `src/providers/root.tsx`)**:
  - Root layout mounts `GestureHandlerRootView` -> `RootProvider` (`SafeAreaProvider` -> `QueryProvider` -> `ReadModelProvider` -> `ThemeProvider`) -> `Stack` alongside root-level `<PortalHost />` and `<Toaster />`.
  - Because `<PortalHost />` is a sibling of `<Stack />`, portalized modal content (`SheetModalContent`, `AlertDialogContent`) does not inherit child React contexts or Expo Router focus context on native. Local modal form providers and nested confirmation dialogs must mount inside `*Content`, while screen-focus-bound queries must run in the route tree above `<SheetModal>`.

## 2. UI, Platform Adaptation & Design System Layer

- **Component & Styling Stack**: React Native Reusables (`src/ui/`) + Uniwind (`src/global.css`), dark-only UI (`userInterfaceStyle: "dark"`), with canonical Tailwind tokens defined in `design/DESIGN.md` and `design/tokens.css`.
- **Platform-Split Primitives**: Cross-platform UI, modal/sheet, toast (`sonner-native` on native / `sonner` on web), and gesture controls split cleanly into `*.shared.ts(x)` (pure logic/contracts), `*.tsx` (native), and `*.web.tsx` (web).
- **Charting & Date Picking**: `react-native-svg` + `d3-scale` + `d3-shape` (1:1 pixel `viewBox`, percentage SVG `<Stop>` offsets, `useThemeColor` + `toSvgId`) and `react-native-ui-datepicker` producing timezone-free ISO calendar dates.
- **Responsiveness & Navigation Shell**: Shared breakpoints (`src/constants/breakpoints.ts` + `useViewportLayout`) drive the responsive `app-shell` (mobile `BottomNavigation`, desktop `Sidebar`, `ScreenContainer`, `HeaderForecastContext`, `ErrorBoundary`), paired with an Android hardware Back stack (`src/utils/android-back-stack.ts`, `src/hooks/use-android-back-handler.ts`).
- **Design Source of Truth**: `design/DESIGN.md` defines theme tokens, typography, numeric/currency formatting, SVG styling, and responsive layout rules; `design/mockups/<area>/` holds current screen mockups.

## 3. Code Organization (Feature-Based)

- `src/app/` - Thin Expo Router routes (`_layout.tsx`, `(tabs)/`, `+not-found.tsx`) composing feature screens without domain logic.
- `src/providers/` - React providers composed in `src/providers/root.tsx` (`QueryProvider`, `ReadModelProvider`).
- `src/store/` - Write layer: Zustand stores (`portfolio.ts`, `settings.ts`), Zod versioned schemas and sequential migrations, sync storage adapters (`expo-sqlite/kv-store` on native, `window.localStorage` on web), `.backup` recovery, debounced draft persistence with lifecycle `flush()`, and precomputed write-time dirty state (`isDirty`, `draftStatusById`, `cashFlowDraftStatusById`). Zero imports from `src/database/`, Drizzle, TanStack Query, or `src/features/read-model/`.
- `src/database/` - Read layer: Disposable SQLite + Drizzle (`drizzle-orm/sqlite-proxy`) read store exposing `ReadModelRepository` (`client.ts`, `repository.ts`, `lifecycle.ts`, `schema/tables.ts`, `schema/generated-ddl.ts`, `executor/`, `writers/`, `queries/`, `models/`). Zero imports from React, React Native, Zustand, TanStack Query, `src/store/`, or `src/features/read-model/`.
- `src/features/` - Feature-based domain modules (`src/features/<feature>/`), organized internally as needed into `components/`, `constants/`, `hooks/`, `models/`, `modifiers/`, `schema/`, `store/`, `utils/`, and co-located `*.test.ts`. Two cross-cutting slices anchor the architecture: `projection-engine/` (strictly pure TypeScript simulation core) and `read-model/` (sole CQRS bridge between write stores, engine, SQLite, and UI); the remaining slices own screen, editor, and shell UI.
- `src/ui/` - Reusable UI primitives (React Native Reusables / Uniwind).
- `src/components/`, `src/constants/`, `src/hooks/`, `src/models/`, `src/utils/` - Shared app-level components, static registries, global hooks, shared domain types, and pure utilities.
- `src/i18n/` - Localization dictionaries (`en` default, `ru`), Hermes `Intl` polyfills (`@formatjs/*`), runtime facade, and cached `Intl.NumberFormat` formatters (including `notation: "compact"`).
- `scripts/` & `tests/` - DDL codegen (`scripts/generate-db-ddl.ts` via `npm run db:gen`), engine/read-model benchmarks (`scripts/bench-projection-engine.ts` via `npm run bench`), canonical anonymized fixtures, mocks, and integration/parity suites (`src/database/parity.test.ts`).

## 4. State, CQRS Read Store & Local-First Persistence

### Layer Boundaries

| Layer                                          | Owns                                                                                                                                                         | Forbidden imports                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `src/features/projection-engine/`              | Pure deterministic math, calendar arithmetic, domain types                                                                                                   | React, Expo, Zustand, Zod, Drizzle, storage, `src/store/`, `src/database/`                              |
| `src/store/`                                   | Durable `savedBaseline`, `workingDraft`, `settings`, Zod validation/migrations, revision-checked write commands, `storageUnavailable` / `recoveryStatus`     | `src/database/`, Drizzle, TanStack Query, `src/features/read-model/`                                    |
| `src/database/`                                | Disposable SQLite schema/DDL, `PromiseMutex`-serialized executors (`expo-sqlite` native, `sql.js` web, `better-sqlite3` Jest), transactional writers/queries | React, React Native, Zustand, TanStack Query, `src/store/`, `src/features/read-model/`                  |
| `src/features/read-model/`                     | `ProjectionCoordinator`, scoped readiness gates, TanStack Query hooks, `queryFn` view-model preparation, `O(M)` runtime modifiers                            | UI components (`src/app/`, feature `components/`)                                                       |
| UI (`src/app/`, `src/components/`, feature UI) | Rendering ready view models, local UI state (input, filter, cursor, layout), dispatching commands                                                            | Runtime `src/database/`, Drizzle, `expo-sqlite`, projection engine runners, direct Zustand domain reads |

### Write Layer (`src/store/`)

- **Zustand + Zod** with explicit `schemaVersion`, sequential migrations (`v -> v + 1`), automatic `.backup` preservation on migration/corruption recovery, and synchronous platform persistence (`expo-sqlite/kv-store` on native, `window.localStorage` on web).
- Draft edits debounce disk writes with guaranteed synchronous `flush()` on explicit commits/reverts/resets and app backgrounding (`AppState` on native; `visibilitychange` + `pagehide` on web via `usePersistenceFlush`).
- `isDirty`, `draftStatusById`, and `cashFlowDraftStatusById` are precomputed atomically on every write mutation; `simHash` hashes `(instruments, cashFlowRules, calculationAnchorDate)` excluding `horizonMonths`.
- `storageUnavailable` is a technical persistence flag independent of SQLite; when device storage fails, a persistent shell-level warning remains visible across primary screens even after `WorkingDraftBar` closes or derived SQLite cache writes succeed.

### Read Layer (`src/database/`) & Execution

- **SQLite + Drizzle (`drizzle-orm/sqlite-proxy`)**: Schema SSOT lives in `src/database/schema/tables.ts` and compiles to `src/database/schema/generated-ddl.ts` via `npm run db:gen` (no ORM `relations`, no `useLiveQuery`, no `ALTER TABLE` chains).
- **Executors & Integrity**: Every connection executes `PRAGMA foreign_keys = ON` and serializes statements/transactions through a `PromiseMutex` (`executor.withExclusiveTransactionAsync` + `createDrizzleDb(txn)`, rejecting nested transactions). Batch writes chunk at <= 50 rows within SQLite's variable budget.
- **Disposable Schema Lifecycle**: `lifecycle.ts` checks `PRAGMA user_version` against `READ_MODEL_SCHEMA_VERSION`; mismatches or recoverable corruption drop derived tables in reverse FK order and rebuild from DDL inside one exclusive transaction without touching user data in `src/store/`.
- **Current Materialized Tables (v1)**: `rm_meta`, `fx_meta`, `fx_rates` (upsert-only `to_display_multiplier`), `rm_instrument_metrics` (fixed 18-month sparkline window), `rm_monthly_series` (`month_index = 0..120`), and `rm_maturity_events`.
- **Target Strict-CQRS Schema (v2, active change `enforce-cqrs-read-boundaries`)**: Adds `rm_draft_meta` (`draft_revision`, `sim_hash`, `anchor_date`, `horizon_months`, `is_dirty`), `rm_draft_instruments` (including target/rollover links and per-instrument editor seed), `rm_cash_flow_rules` (soft target references preserving orphaned rules), and `fx_revision` / `base_currency` / raw rates on `fx_meta` / `fx_rates`. Isolated via a versioned native filename (`mitavel-read-model-v2.db`) so rolling back to a v1 build avoids FK drop failures, and persisted on Web as a versioned `Uint8Array` snapshot in IndexedDB exported post-`COMMIT` outside the SQLite lock.

## 5. Strict CQRS Contract for Current & Future Features

> [!IMPORTANT]
> Existing screens are migrating to this contract under `openspec/changes/enforce-cqrs-read-boundaries`. **All new features (e.g., tax, inflation, expenses overlay, maturity planning, backup settings) MUST follow these rules from day one.**

1. **SQLite Is the Sole Domain Read Source**:
   - Every screen, header widget, empty state, currency/FX display, draft-dirty bar, editor, and preview reads domain data exclusively from SQLite via `src/features/read-model/`.
   - Do not add or consume Zustand selectors for domain snapshots, entity arrays, `isDirty`, draft statuses, `displayCurrency`, or `fxRates` in React components.
2. **Two-Stage Publication & Scoped Readiness (`draft`, `fx`, `forecast`)**:
   - `ProjectionCoordinator` publishes in two stages: stage 1 commits `fx_*` and `rm_draft_*` (unlocking `draft` and `fx` immediately); stage 2 runs the 120-month simulation outside any SQLite transaction and commits `rm_meta` and forecast tables only when `simHash` changes.
   - Each scope exposes a four-state gate (`hydrating | ready | updating | error`). On command acceptance, coordinator moves affected scopes to `updating`, cancels in-flight reads (`cancelQueries`), and marks affected keys stale without refetching (`invalidateQueries({ queryKey, refetchType: "none" })`). Only after SQLite `COMMIT` does the scope return to `ready` and trigger active invalidation (`invalidateQueries({ queryKey })`), preventing both pre-`COMMIT` stale refetches and cross-revision SQL joins.
   - Partial failures stay isolated: a `forecast` failure never blocks `draft` editors, rules, draft controls, empty/upcoming-maturity checks, or `fx` settings.
3. **Thin Query Wrapper & Standard TanStack Query Lifecycle**:
   - `useReadModelQuery` stays a thin wrapper returning standard `UseQueryResult<T, Error>` (no custom `ReadModelEnvelope` wrapper), using `subscribed: useIsFocused()` to pause background tabs and `skipToken` whenever `gate.kind !== "ready"`.
   - Every `rm` query key includes `dbGeneration` (rotated on reopen/rebuild so late completions or errors from an old connection are ignored). Do not set global `placeholderData: keepPreviousData`; TanStack Query retains the previous result for the same key automatically without leaking across entity IDs or filters.
   - `ReadModelBoundary` handles source availability (`hydrating` loading, `error` with scoped coordinator retry, keeping children mounted during `updating`); single-query errors in a `ready` scope expose `query.refetch()` without reopening SQLite.
4. **Zero Collection Preparation on the Render Path**:
   - All indexing, filtering, sorting (including localized `compareText` sorts), sparkline paths, series assembly, and warning derivation execute inside `queryFn` in `src/features/read-model/` (or in a dedicated non-`rm` local TanStack query with `gcTime: 0` for viewport-dependent geometry like D3 chart paths).
   - Components, hooks, selectors, and render-called helpers may perform only state selection, keyed lookups, simple arithmetic, single-value formatting, and pure JSX `.map` over ready view-model items.
   - Requiring `useMemo`, `useCallback`, or closure caches to hide collection work is treated as a boundary violation and refactor trigger; any exception requires explicit review with measured cost and verification criteria.
5. **Portal-Safe Modal Sessions & Revision-Checked Commands**:
   - Modal controllers invoke initial session queries in the route tree _above_ `<SheetModal>` (preserving focus lifecycle on native and web), own local form stores above `ReadModelBoundary`, and mount `<*FormStoreProvider>` and confirmation `AlertDialog`s _inside_ `<SheetModalContent>`.
   - Each editor opens with a single `draft`-scoped session query (returning seed data, `revision`, anchor date, and initial options). Dependent option lists, delete-reference checks, and balance-override previews query strictly on demand. Store `baseRevision` reactively inside the local form store, seed once from fresh (`isSuccess && !isStale && !isFetching`) data, and never include `revision` in form query keys.
   - Write commands accept `expectedRevision` and revalidate revision freshness and domain invariants synchronously in `src/store/`, returning `{ outcome, id, fieldErrors }` rather than domain view models.

## 6. Calculation Engine Boundary

- **Pure TypeScript Core**: `src/features/projection-engine/` owns pure domain types, `runNativePortfolioProjection`, `runPortfolioProjection`, `PROJECTION_ENGINE_VERSION`, and `computeEffectiveYield` with zero React, Expo, storage, Drizzle, or Zod dependencies.
- **Calendar Date Contract**: All domain and engine dates use timezone-free ISO calendar strings (`YYYY-MM-DD`) with pure calendar arithmetic (`actual/365`, `actual/366`) to eliminate timezone and DST drift.
- **Monetary Precision & Rounding**: Daily accrual runs in full JS floating-point precision with deterministic minor-unit rounding at payout and display boundaries (`-0` normalized to `0`).
- **Interactive Runtime Modifiers**: Tax, official/personal inflation, and monthly expenses overlay run as pure `O(1)` / `O(M)` helpers in `src/features/read-model/modifiers/` over the `<= 120` monthly rows returned from SQLite (`computeHorizonSummaryWithModes`, `applyExpensesOverlay`).

## 7. Localization, Currency & Verification Tooling

- **i18n Boundary**: Three-tier contract - (1) domain/store/database/validation return raw values, `TranslationKey`, or `FormError` with zero translation calls; (2) inline UI text uses `useT()`, `useFormatters()`, or `useI18n()`; (3) reusable localized formatting/sorting lives as pure `(i18n: I18n, ...)` helpers called via `useI18n()` in React, `getCurrentI18n()` in imperative handlers, and `getI18n(locale)` in `queryFn` and tests. English (`en`) is default; Russian (`ru`) uses `Intl.PluralRules` and cached `Intl.NumberFormat` pools.
- **Currency Registry**: Extensible registry (`src/constants/currencies.ts`, initially `RUB` and `USD`) with immutable `FxRateTable`, `createCurrencyConverter`, and compile-time localized name enforcement across all dictionaries.
- **Verification & Benchmarks**: `npm run check` runs `format:check` (Prettier), `lint` (ESLint including canonical Tailwind and layer-boundary rules), `types` (`tsc --noEmit`), and `test:check` (Jest with `better-sqlite3` SQLite parity tests). `npm run bench` runs deterministic engine and read-model benchmarks (`scripts/bench-projection-engine.ts`).
