# Mitavel - Architecture

> [!NOTE]
> This document describes the technical stack and architectural boundaries for Mitavel. See [product.md](./product.md) for product domain concepts and [roadmap.md](./roadmap.md) for delivery sequence.

## 1. Platform & Runtime Targets

- **Framework**: Expo (React Native + Expo Router) targeting **iOS, Android, and Web** from a single codebase.
- **Routing & Language**: `src/app/` file-based routing with typed routes, strict TypeScript (`strict: true`), and React Compiler enabled.
- **Web Output Mode**: Local-first client-side web output (`single` SPA) hosted with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` (`vercel.json`) so `expo-sqlite` (`wa-sqlite` + OPFS) runs cleanly alongside browser persistence without SSR hydration mismatches.

## 2. UI & Design System Layer

- **Component & Styling Stack**: React Native Reusables (`src/ui/`) + Uniwind (`src/global.css`).
- **Theme**: Dark-only UI (`userInterfaceStyle: "dark"`), with no light theme or theme switcher in MVP.
- **Charting Stack**: `react-native-svg` + `d3-shape` + `d3-scale` for cross-platform SVG charts across iOS, Android, and Web without Skia/WASM overhead, giving full dark-theme and responsive layout control.
- **Date Picker**: `react-native-ui-datepicker` for cross-platform calendar picking on iOS, Android, and Web, styled via Uniwind `classNames` (with `styles` prop fallback if needed).
- **Design Source of Truth**: `design/DESIGN.md` defines dark-only theme tokens, typography, numeric/currency formatting, SVG chart styling, and responsive layout rules; `design/mockups/<area>/` holds screen mockups.
- **Responsiveness**: Adaptive layouts shared across mobile viewports and desktop/web screens.

## 3. Code Organization (Feature-Based)

- `src/app/` - Thin Expo Router routes (`_layout.tsx`, `(tabs)/`, detail/modal screens) that compose feature screens without embedding business logic.
- `src/features/` - Feature-based domain modules (`src/features/<feature>/`), organized internally as needed into `components/`, `constants/`, `hooks/`, `models/`, `modifiers/`, `schema/`, `utils/`, and co-located `*.test.ts`. `src/features/projection-engine/` is strictly pure TypeScript; `src/features/read-model/` orchestrates write-time materialization and TanStack Query read hooks.
- `src/ui/` - Reusable UI primitives (React Native Reusables / Uniwind).
- `src/components/` - Shared app-level composite components.
- `src/store/` - Write layer: Zustand stores, Zod versioned schema and migrations, sync storage adapters, and draft/baseline state (`workingDraft`, `savedBaseline`, `isDirty`, `draftStatusById`). Has zero imports from `src/database/` or `src/features/read-model/`.
- `src/database/` - Read layer: Disposable local SQLite + Drizzle (`drizzle-orm/sqlite-proxy`) read store exposing a typed `ReadModelRepository` facade (`executor/`, `schema/`, `writers/`, `queries/`, `lifecycle.ts`). Has zero imports from React, Zustand, TanStack Query, or `src/store/`.
- `src/providers/` - App-level React providers composed inside `RootProvider` (`QueryProvider` with offline-first TanStack Query profile, `ReadModelProvider`).
- `src/i18n/` - Localization dictionaries, runtime setup, and cached `Intl.NumberFormat` formatters.
- `tests/` - Cross-feature integration tests, canonical anonymized fixtures, mocks, and test helpers.

## 4. State, CQRS Read Store & Local-First Persistence

- **CQRS Separation (Write vs Read)**:
  - **Write Layer (`src/store/`)**: **Zustand + Zod** with explicit schema versioning, sequential migrations, `.backup` recovery, and full JSON export/import. Platform adapters (`.native.ts` using `expo-sqlite/kv-store`, `.web.ts` using `window.localStorage`) persist `savedBaseline` and `workingDraft` with debounced draft writes and explicit/lifecycle `flush()` (`AppState` on native; `visibilitychange` + `pagehide` on web). `isDirty` and `draftStatusById` are precomputed once on write.
  - **Read Layer (`src/database/`)**: Disposable materialized SQLite Read Store (`expo-sqlite` `openDatabaseAsync` + `drizzle-orm/sqlite-proxy` + `drizzle-kit export` -> `generated-ddl.ts`) storing 6 flat tables (`rm_meta`, `fx_meta`, `fx_rates`, `rm_instrument_metrics`, `rm_monthly_series` for `month_index = 0..120`, `rm_maturity_events`) with `PRAGMA foreign_keys = ON` per connection, upsert-only `fx_rates` (`to_display_multiplier`), and `PRAGMA user_version` rebuilds without `ALTER TABLE` migration chains.
  - **Orchestration & UI Queries (`src/features/read-model/`)**: `ProjectionCoordinator` runs outside React with a serialized latest-wins queue, materializing native 120-month projections on `(instruments, cashFlowRules, calculationAnchorDate)` changes (`simHash` excludes `horizonMonths`) and upserting `fx_rates` + `fx_meta.display_currency` on FX/currency changes. UI screens read precomputed slices via `@tanstack/react-query` configured with an offline-first local profile (`networkMode: "always"`, `staleTime: Infinity`, `retry: false`, `subscribed: isFocused`, `placeholderData: keepPreviousData`) and apply interactive `O(1)` / `O(M)` modifiers (`After-Tax`, `Inflation`, `Expenses`) in pure runtime helpers.

## 5. Calculation Engine Boundary

- **Pure TypeScript Core**: `src/features/projection-engine/` is an isolated, framework-agnostic TypeScript module that owns the pure domain types and math with zero dependencies on React, Expo, storage adapters, or Zod. `src/store/` Zod schemas validate persisted and imported data against those domain types.
- **Calendar Date Contract**: All domain and engine dates use timezone-free ISO calendar date strings (`YYYY-MM-DD`) with pure calendar arithmetic to avoid local timezone and DST drift.
- **Monetary Precision & Rounding**: Daily accrual accumulation runs in full JS floating-point precision with deterministic rounding to currency minor units at payout and display boundaries.
- **Deterministic, Bounded & Testable**: Given a portfolio snapshot, a bounded projection horizon, and calculation modifiers, the engine produces deterministic projections and deltas, backed by unit tests and performance benchmarks to keep live recalculation and speculative preview deltas responsive.

## 6. Localization & Currency Extensibility

- **i18n**: Typed keyed localization dictionaries with English (`en`) as the default language and Russian (`ru`) built in, using `Intl.PluralRules` and `Intl.NumberFormat` for Russian pluralization and locale-aware currency/number formatting, structured to add additional locales without touching domain logic.
- **Currency Registry**: Extensible currency definitions (`RUB` and `USD` initially) paired with user-editable manual FX rates for offline portfolio aggregation.
