# Proposal

## Why

Mitavel's core value proposition is a local-first, deterministic, live-recalculating compound interest calculator and portfolio projection simulator for fixed-income and savings instruments. Before rollovers, cash flows, persistent draft/baseline state, or composable calculation modes can be built, the project needs the pure TypeScript accrual core (`src/features/projection-engine/`) that implements timezone-free calendar-day accrual (`actual/365` and `actual/366`), payout schedules, daily vs minimum monthly balance accrual, deterministic intraday event ordering, balance-anchor roll-forward, and cross-instrument interest routing with validation and safe runtime fallbacks.

## What Changes

- Add pure TypeScript timezone-free calendar date types and Gregorian arithmetic (`YYYY-MM-DD`, strict validation, leap years, day-count, month-end clamping) with zero external date-library, React, Expo, storage, or Zod dependencies.
- Define pure domain models for fixed-income and open-ended instruments (`term_deposit`, `savings_account`), capability flags (`replenishable`, `partialWithdrawalAllowed`), payout schedules (`first_day_of_month`, `last_day_of_month`, `day_of_month`, `at_maturity`), savings accrual bases (`daily_balance`, `min_monthly_balance`), interest routing (`capitalize`, `transfer`, `withdraw`), intraday phases, extensible phase hooks, and projection outputs.
- Implement calendar-day accrual math (`actual/365` / `actual/366`, opening date excluded, closing/maturity date included, full JS floating-point daily accumulation, deterministic rounding to currency minor units via `roundToCurrencyMinorUnits` at payout boundaries, and `-0` normalization).
- Implement deterministic 6-phase intraday event ordering (`daily_accrual` -> `interest_payout` -> `payout_routing` -> `maturity_transition` -> extensible slots for `scheduled_cash_flow` and `tax_and_expense_outflow`) and balance-anchor roll-forward (`balanceAnchorDate < calculationAnchorDate`) without double-crediting routing targets prior to their `balanceAnchorDate`.
- Implement cross-instrument interest routing validation (detecting self-cycles, multi-hop cycles, missing targets, non-replenishable targets, and cross-currency transfers) and safe runtime fallback to external withdrawal with structured warnings.

## Capabilities

### New Capabilities

- `core-accrual-engine`: Pure TypeScript calendar-day accrual engine, payout scheduling, daily vs minimum monthly balance calculation, deterministic intraday event ordering, balance-anchor roll-forward, and cross-instrument interest routing with validation and safe runtime fallbacks.

### Modified Capabilities

<!-- No existing capability requirements are changing. -->

## Out of Scope

Aligned with `docs/roadmap.md`, the following are explicitly out of scope for `core-accrual-engine` and belong to subsequent changes:

- Maturity principal actions (rollovers into planned successor deposits, principal transfers) and planned successor instruments (`rollovers-and-cashflows-engine`).
- Recurring contributions and one-off cash-flow rules (`rollovers-and-cashflows-engine`).
- Multi-currency portfolio-level aggregation, full canonical scenario integration verification, and live-recalculation performance benchmarks (`rollovers-and-cashflows-engine`).
- Zustand store, Zod schemas/migrations, platform storage persistence, and Working Draft vs Saved Baseline state (`portfolio-store-and-draft-state`).
- Composable calculation modes: tax, official/personal inflation, and monthly expenses overlay (Phase 4).
- Any UI screens, components, charts, or React hooks (Phase 3+).

## Impact

- New pure TypeScript feature module under `src/features/projection-engine/` with co-located unit tests (`*.test.ts`) and cross-module pure-boundary verification tests under `tests/`.
- Reuses existing pure currency types and minor-unit rounding utilities (`@/models/currency` and `@/utils/currency`).
- No changes to `src/app/`, `src/store/`, `src/ui/`, `src/i18n/`, or existing specifications.
