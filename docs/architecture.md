# Mitavel - Architecture

> [!NOTE]
> This document describes the technical stack and architectural boundaries for Mitavel. See [product.md](./product.md) for product domain concepts and [roadmap.md](./roadmap.md) for delivery sequence.

## 1. Platform & Runtime Targets

- **Framework**: Expo (React Native + Expo Router) targeting **iOS, Android, and Web** from a single codebase.
- **Routing & Language**: `src/app/` file-based routing with typed routes, strict TypeScript (`strict: true`), and React Compiler enabled.
- **Web Output Mode**: Local-first client-side web output (`single` SPA) so browser persistence runs cleanly without SSR or static pre-render hydration mismatches.

## 2. UI & Design System Layer

- **Component & Styling Stack**: React Native Reusables (`src/ui/`) + Uniwind (`src/global.css`).
- **Theme**: Dark-only UI (`userInterfaceStyle: "dark"`), with no light theme or theme switcher in MVP.
- **Charting Stack**: `react-native-svg` + `d3-shape` + `d3-scale` for cross-platform SVG charts across iOS, Android, and Web without Skia/WASM overhead, giving full dark-theme and responsive layout control.
- **Date Picker**: `react-native-ui-datepicker` for cross-platform calendar picking on iOS, Android, and Web, styled via Uniwind `classNames` (with `styles` prop fallback if needed).
- **Design Source of Truth**: `design/DESIGN.md` defines dark-only theme tokens, typography, numeric/currency formatting, SVG chart styling, and responsive layout rules; `design/mockups/<area>/` holds screen mockups.
- **Responsiveness**: Adaptive layouts shared across mobile viewports and desktop/web screens.

## 3. Code Organization (Feature-Based)

- `src/app/` - Thin Expo Router routes (`_layout.tsx`, `(tabs)/`, detail/modal screens) that compose feature screens without embedding business logic.
- `src/features/` - Feature-based domain modules (`src/features/<feature>/`), organized internally as needed into `components/`, `constants/`, `hooks/`, `models/`, `schema/`, `selectors/`, `utils/`, and co-located `*.test.ts`. `src/features/simulation-engine/` is strictly pure TypeScript.
- `src/ui/` - Reusable UI primitives (React Native Reusables / Uniwind).
- `src/components/` - Shared app-level composite components.
- `src/store/` - Zustand store, Zod versioned schema and migrations, platform storage adapters, and draft/baseline state.
- `src/i18n/` - Localization dictionaries and runtime setup.
- `tests/` - Cross-feature integration tests, canonical anonymized fixtures, mocks, and test helpers.

## 4. State & Local-First Persistence

- **State Management & Schema Validation**: **Zustand + Zod** with explicit schema versioning and migrations.
- **Platform Storage (Unified Synchronous Adapter)**: Platform-specific files (`.native.ts` / `.web.ts`) exposing a single synchronous key-value interface:
  - Native (iOS / Android): `expo-sqlite/kv-store` (sync API; compatible with Expo Go with no custom native build required).
  - Web: native `window.localStorage` (sync API; avoids WASM SQLite and COOP/COEP header requirements).
- **Draft vs Baseline Support**: Store persists both `savedBaseline` and `workingDraft` across app restarts and page reloads, enabling instant what-if recalculation so users can resume an unfinished draft or explicitly save/revert it.
- **Portability**: Full JSON export/import backup and restore validated through the Zod schema.

## 5. Calculation Engine Boundary

- **Pure TypeScript Core**: `src/features/simulation-engine/` is an isolated, framework-agnostic TypeScript module that owns the pure domain types and math with zero dependencies on React, Expo, storage adapters, or Zod. `src/store/` Zod schemas validate persisted and imported data against those domain types.
- **Calendar Date Contract**: All domain and engine dates use timezone-free ISO calendar date strings (`YYYY-MM-DD`) with pure calendar arithmetic to avoid local timezone and DST drift.
- **Monetary Precision & Rounding**: Daily accrual accumulation runs in full JS floating-point precision with deterministic rounding to currency minor units at payout and display boundaries.
- **Deterministic, Bounded & Testable**: Given a portfolio snapshot, a bounded projection horizon, and calculation modifiers, the engine produces deterministic projections and deltas, backed by unit tests and performance benchmarks to keep live recalculation and speculative preview deltas responsive.

## 6. Localization & Currency Extensibility

- **i18n**: Typed keyed localization dictionaries with English (`en`) as the default language and Russian (`ru`) built in, using `Intl.PluralRules` and `Intl.NumberFormat` for Russian pluralization and locale-aware currency/number formatting, structured to add additional locales without touching domain logic.
- **Currency Registry**: Extensible currency definitions (`RUB` and `USD` initially) paired with user-editable manual FX rates for offline portfolio aggregation.
