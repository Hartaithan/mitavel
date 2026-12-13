# Proposal

## Why

`core-accrual-engine` established daily interest accrual, payout schedules, and cross-instrument interest routing, leaving Phases 4 (`maturity_transition`) and 5 (`scheduled_cash_flow`) as extension hooks and returning raw cross-currency sums without FX conversion. To run realistic end-to-end portfolio projections - including the canonical 18-month multi-currency scenario in `docs/product.md` - the pure TypeScript simulation core needs maturity actions, recurring and one-off cash-flow rules, multi-currency portfolio aggregation, and verified live-recalculation performance before Phase 2 persistence and Phase 3 UI are built on top of it.

## What Changes

- **Maturity actions & planned successor rollovers (Phase 4)**: Support fixed-term deposit maturity actions (`rollover` into a planned successor instrument with full principal or custom amount, `transfer` principal to another replenishable instrument, and `withdraw` externally / leave idle), with static validation, runtime fallbacks with structured i18n-ready warnings, pre-anchor matured deposit handling, and deterministic maturity event recording.
- **Recurring & one-off cash-flow rules (Phase 5)**: Support scheduled `contribution` (top-up) and `withdrawal` rules (inheriting target instrument currency) on both recurring cadences (`weekly`, `biweekly`, `monthly`, `quarterly`, `annual`) and one-off calendar dates, with static UI validation (`validateCashFlowRules`), capability flag enforcement (`replenishable`, `partialWithdrawalAllowed`), balance-anchor roll-forward guards, and non-throwing runtime warnings on skipped or shortfall-clamped flows.
- **Portfolio projection orchestrator & multi-currency aggregation**: Add a pure TypeScript `runPortfolioProjection` entry point that composes `runAccrualEngine` via `IntradayHooks`, tracks `openingSnapshot`, active capital, cumulative idle capital, total capital, both paid and accrued monthly income series plus `monthlyRunRate`, and aggregates snapshots and clearly named totals into a selected `displayCurrency` using `createCurrencyConverter(fxRates)` alongside per-currency breakdowns.
- **Canonical scenario verification & performance benchmarks**: Add reusable anonymized canonical portfolio fixtures under `tests/fixtures/` matching `docs/product.md` Section 3 (syncing `Bank C Rollover Deposit` maturity action and idle semantics in `docs/product.md`), end-to-end integration tests verifying independent reference numbers, cross-instrument routing, and `Bank C Deposit` -> `Bank C Rollover Deposit` transition, plus a dedicated benchmark script (`npm run bench`) covering single-run and batch live-recalculation latency on 18-month and 120-month horizons.
- **Out of Scope**:
  - Inter-instrument cash-flow transfers (`kind: "transfer"` as a cash-flow rule) and delayed-gap rollovers (`successor.startDate > source.maturityDate`).
  - Zustand store, Zod schemas, platform storage adapters, and draft/baseline persistence (`portfolio-store-and-draft-state`).
  - Phase 6 calculation modes: tax engine, inflation purchasing-power adjustments, and monthly expenses overlay (`mode-toggles-and-deltas`, `tax-mode`, `inflation-mode`, `expenses-overlay-mode`).
  - UI components, screens, charts, and maturity-planning before/after delta UI (`portfolio-instruments-ui`, `cash-flows-ui`, `projection-dashboard`, `maturity-planning-ui`).
  - Post-MVP analysis modes (reinvestment impact, rate sensitivity, reverse goal calculator).

## Capabilities

### New Capabilities

- `rollovers-and-cashflows-engine`: Pure TypeScript maturity actions (rollover into planned successor, principal transfer, external withdrawal), recurring and one-off cash-flow rules, multi-currency portfolio aggregation into display currency, canonical reference scenario verification, and live-recalculation performance benchmarks.

### Modified Capabilities

<!-- None - core-accrual-engine requirements remain unchanged and are composed via IntradayHooks. -->

## Impact

- **Engine modules (`src/features/projection-engine/`)**: Adds optional `maturityAction` on `TermDepositInstrument` (ignored by `runAccrualEngine` and validated/executed by `runPortfolioProjection` so `core-accrual-engine` behavior remains unchanged), cash-flow rule and portfolio projection models, discriminated `PortfolioWarning` union, maturity/cash-flow validation and execution utilities, multi-currency aggregation utilities, and `runPortfolioProjection` orchestrator while preserving strict pure TypeScript isolation (zero React, Expo, Zustand, storage, Zod, or external date-library imports).
- **Shared currency reuse**: Imports pure helpers (`createCurrencyConverter`, `DEFAULT_DISPLAY_CURRENCY`, `DEFAULT_FX_RATES`, `roundToCurrencyMinorUnits`) from `@/utils/currency`, `@/utils/currency-converter`, `@/constants/currencies`, and `@/models/currency`.
- **Tests, benchmarks & docs (`tests/`, `src/features/projection-engine/**/*.test.ts`, `docs/product.md`)**: Adds unit tests for maturity actions, cash-flow scheduling/validation, and multi-currency aggregation, canonical scenario integration tests with reference values under `tests/`, a dedicated benchmark script (`npm run bench`), and a minor sync to `docs/product.md` Section 3.
