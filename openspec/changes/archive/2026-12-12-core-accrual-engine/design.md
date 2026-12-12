# Design

## Context

`core-accrual-engine` is the first Phase 2 deliverable in `docs/roadmap.md` and establishes the pure TypeScript simulation core under `src/features/projection-engine/`. See `proposal.md` for motivation and `specs/core-accrual-engine/spec.md` for behavioral requirements.

Existing foundations reused directly:

- `@/models/currency` (`CurrencyCode`) and `@/utils/currency` (`roundToCurrencyMinorUnits`, `isCurrencyCode`), which already satisfy pure TypeScript isolation with zero React, Expo, Zustand, Zod, or `dayjs` dependencies.
- `src/i18n/format.ts` already establishes decimal ratios for rates (`0.125` represents `12.5%`).

## Goals / Non-Goals

**Goals:**

- Provide a self-contained, deterministic, pure TypeScript accrual engine under `src/features/projection-engine/` with zero UI, storage, Zod, or date-library dependencies.
- Model fixed-term deposits and open-ended savings accounts, payout schedules, `daily_balance` vs `min_monthly_balance` accrual, 6-phase intraday ordering, balance-anchor roll-forward, and cross-instrument interest routing.
- Expose clean extensible intraday phase hooks (`IntradayHooks`) so `rollovers-and-cashflows-engine` and Phase 4 calculation modes can attach behavior to phases 4, 5, and 6 without rewriting the daily accrual loop.

**Non-Goals:**

- Maturity rollovers, principal transfers, recurring contributions, one-off cash flows, and multi-currency portfolio aggregation (`rollovers-and-cashflows-engine`).
- Zustand persistence, Zod validation schemas, or UI components.

## Module Architecture

```text
src/features/projection-engine/
+-- models/
|   +-- accrual-engine.ts        # Internal engine runtime, day context, and parameter contracts
|   +-- calendar-date.ts         # CalendarDate brand/type and parsed date parts
|   +-- instrument.ts            # Instrument union, capability flags, schedules, routing
|   +-- simulation.ts            # Intraday phases, hooks, warnings, engine input/output
+-- utils/
|   +-- calendar-date.ts         # Pure Gregorian calendar arithmetic & validation
|   +-- calendar-date.test.ts
|   +-- payout-schedule.ts       # Payout date matching & maturity final-payout checks
|   +-- payout-schedule.test.ts
|   +-- routing.ts               # Routing graph validation (cycles/targets) & fallback
|   +-- routing.test.ts
+-- engine/
    +-- predicates.ts            # Named domain predicates and zero normalization
    +-- validation.ts            # Upfront instrument shape and invariant validation
    +-- phases.ts                # Daily 6-phase execution helpers and result builder
    +-- accrual-engine.ts        # Top-level runAccrualEngine orchestrator
    +-- accrual-engine.test.ts
```

## Decisions

### 1. Pure Gregorian Integer Arithmetic Instead of `Date` or `dayjs`

- **Decision**: Implement `CalendarDate` (`YYYY-MM-DD`) parsing, validation, `addDays`, `diffDays`, `addMonths`, and `daysInYear` using pure integer Gregorian civil-date math (Howard Hinnant's civil/day-count formulas).
- **Rationale**: Keeps `src/features/projection-engine/` 100% free of `dayjs` and host JS `Date` timezone/DST pitfalls while staying compact and fast.
- **Alternative considered**: Reusing `dayjs` in UTC mode; rejected to keep the engine zero-dependency and strictly isolated from UI formatting libraries.

### 2. Rate Representation & Monetary Rounding Boundary

- **Decision**: Represent `annualRate` as a decimal ratio (e.g., `0.125` for 12.5% p.a.), accumulate daily interest in full JS `number` precision (`balance * annualRate / daysInYear(year)`), and round at payout boundaries with `roundToCurrencyMinorUnits(amount, instrument.currency)` (normalizing `-0` to `0`).
- **Rationale**: Matches `docs/architecture.md` ("full JS floating-point precision with deterministic rounding to currency minor units at payout and display boundaries") and aligns with `formatPercent` in `src/i18n/format.ts`.
- **Alternative considered**: Storing basis points or rounding daily; rejected because daily rounding causes material drift on small balances and diverges from `docs/architecture.md`.

### 3. `min_monthly_balance` Accrual State Machine

- **Decision**: Restrict `min_monthly_balance` savings accounts to `first_day_of_month` payout schedule (rejecting other schedules with `RangeError`). Maintain per-month state (`monthKey`, `minBalance`, integer `activeDaysInMonth`, and `windowActiveDaysInMonth` for roll-forward `totalAccrued` isolation) and compute settled monthly interest as `minBalance * annualRate * (activeDaysInMonth / daysInYear(year))`. On `first_day_of_month`, settle the completed prior month's interest in Phase 2 (`interest_payout`), apply Phase 3 (`payout_routing`), and initialize the new month's `minBalance` AFTER Phase 3 so capitalized interest and 1st-of-month incoming transfers enter the new month's opening/minimum balance; Phase 5 inflows on day 1 and all inflows on days `2..31` never raise `minBalance`, while outflows lower `minBalance` for the full month.
- **Rationale**: Integer `activeDaysInMonth` avoids repeated floating-point addition of `1 / daysInYear(year)` within a single calendar month while preserving exact `actual/365` / `actual/366` denominators. Post-Phase-3 initialization on the 1st of the month resolves the Phase 1 vs Phase 3 conflict cleanly.
- **Alternative considered**: Summing `1 / daysInYear(year)` per day or supporting `last_day_of_month` / `day_of_month` on `min_monthly_balance`; rejected due to float drift and ambiguity with intraday outflows.

### 4. Deterministic 6-Phase Intraday Pipeline & Extensibility Hooks

- **Decision**: Sort instruments deterministically by `id` (ASCII lexical order, rejecting duplicate IDs with `RangeError`) and execute each calendar day in 6 explicit phases:
  1. `daily_accrual`
  2. `interest_payout`
  3. `payout_routing`
  4. `maturity_transition` (marks maturing `term_deposit` as `matured` before invoking `onMaturityTransition`)
  5. `scheduled_cash_flow` (extensible hook)
  6. `tax_and_expense_outflow` (extensible hook)
     Provide `creditBalance` and `debitBalance` helpers on `IntradayHookContext` so Phase 4/5/6 hooks mutate balances and update `minBalance` uniformly. Phase 4/5/6 hooks also run during roll-forward (`isRollForward: true`), so hook callers must check `ctx.date >= target.instrument.balanceAnchorDate` (or `!ctx.isRollForward`) before mutating balances.
- **Rationale**: Guarantees permutation invariance across input arrays, enforces the domain rule that payouts routed on day `D` do not earn interest on day `D`, and provides clean extension points (`IntradayHooks`) for `rollovers-and-cashflows-engine` and Phase 4 modes.
- **Alternative considered**: Hardcoding a 4-phase loop or allowing direct state mutation in hooks; rejected because future phases need uniform `minBalance` tracking.

### 5. Routing Graph Validation, Cycle Pre-Detection, and Runtime `withdraw` Fallback

- **Decision**: `validateInterestRouting` rejects `transfer` routing when `source.currency !== target.currency`, alongside self-cycles, multi-hop cycles (DFS 3-color marking), missing targets, and `replenishable: false` targets. `runAccrualEngine` also runs cycle pre-detection before the daily loop. At runtime, any invalid, cyclic, dormant (`payoutDate < target.startDate`), or matured (`term_deposit` with `target.maturityDate <= payoutDate`, including same-day maturity) target falls back to `withdraw` and emits a structured `SimulationWarning`.
- **Rationale**: Prevents silent cross-crediting on unvalidated cycles and avoids crediting deposits on the exact day they mature and close.
- **Alternative considered**: Allowing same-day routing into a maturing deposit; rejected because the deposit closes in Phase 4 immediately after Phase 3.

### 6. Start-of-Day Anchor Semantics, Half-Open Projection Window, and Roll-Forward Isolation

- **Decision**: Treat `balanceAnchorDate` and `calculationAnchorDate` as opening (start-of-day) balances: instruments are active on day `D` when `D >= balanceAnchorDate`, `D > startDate`, and `D <= maturityDate` (with `accruedInterest` starting at `0` on `balanceAnchorDate`). For non-maturity `first_day_of_month` payouts on `daily_balance`, Phase 2 settles interest accrued prior to that day while day 1's opening-balance accrual enters `unroundedAccrued` after Phase 2. When any instrument has `balanceAnchorDate < calculationAnchorDate`, run roll-forward from `min(balanceAnchorDate)` through `calculationAnchorDate - 1` (bounded to `<= 120` months prior), skipping target credits only when `payoutDate < target.balanceAnchorDate`. Run the projection over the half-open window `[calculationAnchorDate, addMonths(calculationAnchorDate, horizonMonths))` (`1..120` months), emitting monthly snapshots at calendar month-ends inside the window (plus the final day if mid-month) and excluding historical roll-forward events/totals/warnings from the returned projection result.
- **Rationale**: Ensures `balanceAnchorDate === calculationAnchorDate` accrues all 31 days of October (no off-by-one day loss), credits 1st-of-month payouts on `calculationAnchorDate`, aligns 18-month projections cleanly with full calendar months, and prevents historical roll-forward payouts from inflating projected income.

## Risks / Trade-offs

- [Floating-point noise or sub-minor-unit accruals rounding to `0`] -> Guard `unroundedAccrued <= 0` and carry forward positive `unroundedAccrued` when `roundToCurrencyMinorUnits` yields `0` without emitting a zero payout event; normalize `-0` to `0` at every rounding boundary.
- [Unbounded roll-forward span from stale `balanceAnchorDate`] -> Enforce `balanceAnchorDate >= addMonths(calculationAnchorDate, -120)` alongside `1..120` months for `horizonMonths`, throwing `RangeError` when exceeded.
- [Invalid instrument invariants from live-editing] -> Validate duplicate IDs, negative/non-finite numbers, `day_of_month` (`1..31` integer), `balanceAnchorDate > calculationAnchorDate` (when `startDate <= calculationAnchorDate`), `balanceAnchorDate !== startDate` (when `startDate > calculationAnchorDate`), `balanceAnchorDate < startDate`, and `maturityDate <= startDate` upfront with `RangeError`.
