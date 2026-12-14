# Proposal

## Why

Phase 2's pure TypeScript simulation engine (`core-accrual-engine` and `rollovers-and-cashflows-engine`) can now compute deterministic multi-currency portfolio projections, but the application has no persisted portfolio state, no runtime schema validation/migration boundary, and no Working Draft vs Saved Baseline workflow. Before Phase 3 UI screens can create instruments, edit cash flows, run live what-if experiments, or survive app restarts and browser reloads, Mitavel needs a local-first Zustand + Zod persistence layer backed by a unified synchronous storage adapter across native and web.

## What Changes

- **Unified synchronous platform storage adapter**: Add platform-specific storage modules under `src/store/storage/` exposing a single synchronous key-value interface (`getItem`, `setItem`, `removeItem`) backed by `expo-sqlite/kv-store` sync API on native (iOS/Android, Expo Go compatible) and `window.localStorage` on web, plus a safe in-memory fallback that reports `storageUnavailable` for tests and restricted browser environments.
- **Versioned Zod schemas & migration pipeline**: Add `zod` and define versioned schemas (`schemaVersion: 1`) in `src/store/schema/` strictly aligned at compile time with pure domain types from `src/features/projection-engine/models/`, `src/models/currency.ts`, and `src/i18n/types.ts` (enforcing `validateProjectionInput` and `assertValidCashFlowRules` invariants and tiered settings recovery with forward-compatible `fxRates` merging), along with a dedicated synchronous persistence helper (`src/store/storage/persistence.ts`), sequential migration runner (writing migrated data back after backing up raw payloads), and safe fallback recovery that preserves raw payloads in `<key>.backup`.
- **Portfolio Zustand store with persisted Working Draft vs Saved Baseline**: Add `usePortfolioStore` in `src/store/portfolio.ts` persisting both `savedBaseline` and `workingDraft` (`instruments`, `cashFlowRules`, `calculationAnchorDate`, `horizonMonths`) synchronously across restarts, exposing deterministic structural dirty-state detection, draft commit/revert actions (`saveDraftAsBaseline`, `revertDraftToBaseline`), working-draft CRUD mutations for instruments and cash-flow rules, force balance override (`overrideInstrumentBalance`), full snapshot replacement, persistence/recovery status, and granular selector hooks.
- **Settings store persistence**: Wire the existing `useSettingsStore` (`locale`, `displayCurrency`, `fxRates`) to the same unified synchronous persistence layer and versioned Zod schema/migration pipeline (preserving all existing exports, defaults, and slice isolation) and expose dedicated persistence-status hooks in `src/hooks/use-settings-persistence.ts`.
- **Out of Scope**:
  - UI components and screens for instruments, cash flows, draft bar, onboarding, or settings (`portfolio-instruments-ui`, `cash-flows-ui`, `draft-controls-ui`, `onboarding-and-sample-portfolio`, `app-settings-and-backup`).
  - Calculation mode configuration state for tax, inflation, and monthly expenses overlay (`mode-toggles-and-deltas`, `tax-mode`, `inflation-mode`, `expenses-overlay-mode`).
  - JSON backup file export/import UI and platform file/share integrations (`app-settings-and-backup`).
  - Any changes to `src/features/projection-engine/` math or purity boundaries (the engine remains zero-dependency pure TypeScript).

## Capabilities

### New Capabilities

- `portfolio-store-and-draft-state`: Local-first portfolio and settings persistence via a unified synchronous platform storage adapter (`expo-sqlite/kv-store` on native, `window.localStorage` on web), versioned Zod schemas and sequential migrations aligned with pure engine types, and a Zustand portfolio store managing persisted Working Draft vs Saved Baseline state, dirty detection, save/revert, force balance override, and working-draft CRUD mutations.

### Modified Capabilities

<!-- None - existing `currency` and `i18n` requirements remain intact; persisting `useSettingsStore` preserves all specified defaults, actions, and selector isolation. -->

## Impact

- **Dependencies (`package.json`)**: Adds `zod` and `expo-sqlite` (via Expo-compatible version matching SDK 58).
- **Store & schema modules (`src/store/`, `src/hooks/`)**: Adds `src/store/storage/` (`.native.ts`, `.web.ts`, fallback/types), `src/store/schema/` (portfolio & settings Zod schemas and migration pipeline), `src/store/storage/persistence.ts` (dedicated synchronous persistence helper without Zustand `persist` middleware), `src/store/portfolio.ts` (Zustand store + draft/baseline logic), `src/hooks/use-portfolio.ts` and `src/hooks/use-settings-persistence.ts` (granular React hooks), and updates `src/store/settings.ts` to persist through the shared synchronous persistence layer.
- **Engine isolation**: `src/features/projection-engine/` is imported only for types and pure helpers; zero Zod, Zustand, Expo, or storage dependencies enter the engine.
- **Test infrastructure (`tests/`, `src/store/**/*.test.ts`)**: Updates test setup to isolate persisted storage between tests and adds comprehensive unit and integration tests covering storage adapters, Zod validation/migrations, draft/baseline lifecycle, force balance override, restart rehydration, and canonical portfolio round-trips.
