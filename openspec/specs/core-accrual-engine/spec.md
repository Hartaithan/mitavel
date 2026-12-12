# core-accrual-engine Specification

## Purpose

Provides the pure TypeScript calendar-day accrual engine, payout scheduling, daily and minimum monthly balance accrual, deterministic intraday event ordering, balance-anchor roll-forward, and cross-instrument interest routing with validation and safe runtime fallbacks.

## Requirements

### Requirement: Pure TypeScript Module Isolation and Determinism

The simulation engine module MUST run in pure TypeScript with zero imports from React, Expo, Zustand, platform storage adapters, Zod, or external date libraries, and identical inputs MUST produce deeply equal outputs without mutating inputs or reading the host clock or local timezone.

#### Scenario: Importing and running the accrual engine in isolation

- **WHEN** a pure TypeScript consumer or test imports the accrual engine and runs a projection twice with identical inputs
- **THEN** the module executes without UI, framework, or storage dependencies, leaves input objects unmutated, and produces identical results regardless of host timezone

### Requirement: Timezone-Free Calendar Date Contract and Arithmetic

All engine dates SHALL be represented as strict `YYYY-MM-DD` calendar date strings with pure Gregorian calendar arithmetic supporting leap years (`400`-year and `4`-year rules excluding non-leap centuries), day addition, day difference, month addition with month-end clamping, and target day-of-month clamping.

#### Scenario: Rejecting malformed or impossible calendar dates

- **WHEN** the engine receives a malformed date string or an impossible calendar date such as `2026-02-29`, `2026-04-31`, or `2026-13-01`
- **THEN** calendar date validation rejects the input with a `RangeError`

#### Scenario: Clamping day-of-month and leap-year boundaries

- **WHEN** resolving day `31` in February `2026`, February `2028`, and April `2026`, or querying days in year `2026`, `2028`, `2100`, and `2000`
- **THEN** day `31` resolves to `2026-02-28`, `2028-02-29`, and `2026-04-30`, and year lengths are `365`, `366`, `365`, and `366` respectively

### Requirement: Instrument Validation and Lifecycle Boundaries

Input validation MUST reject duplicate instrument IDs, negative or non-finite numeric fields, out-of-range `day_of_month` values, and inconsistent instrument date invariants with `RangeError`. Future-starting instruments remain dormant until `startDate` (including instruments with `startDate >= endDate`, which remain dormant with `0` accrual throughout the projection window), and already-matured deposits accrue `0`.

#### Scenario: Rejecting duplicate IDs and invalid numeric or date invariants

- **WHEN** inputs contain duplicate instrument IDs, a negative balance or rate, `day_of_month: 32`, `balanceAnchorDate > calculationAnchorDate` (for `startDate <= calculationAnchorDate`), `balanceAnchorDate !== startDate` (for future-starting `startDate > calculationAnchorDate`), `balanceAnchorDate < startDate`, or `maturityDate <= startDate`
- **THEN** validation throws a `RangeError`

#### Scenario: Future-starting and already-matured instruments

- **WHEN** an instrument has `startDate` `2026-11-15` with `calculationAnchorDate` `2026-10-01`, or a term deposit has `maturityDate` `2026-09-15`
- **THEN** the future instrument remains dormant with `0` accrual until `2026-11-16`, and the matured deposit is marked matured and accrues `0`

### Requirement: Calendar-Day Accrual and Day-Count Boundaries

`balanceAnchorDate` and `calculationAnchorDate` represent opening (start-of-day) balances. Interest SHALL accrue on day `D` when `D >= balanceAnchorDate`, `D > startDate`, and `D <= maturityDate` using `balance * annualRate / daysInYear(year)` (`annualRate` as decimal ratio), starting `accruedInterest` at `0` on `balanceAnchorDate` and rounding to currency minor units at payout boundaries while normalizing `-0` to `0`.

#### Scenario: Accruing across a leap-year boundary with opening excluded and maturity included

- **WHEN** a term deposit of `1,000,000` RUB at `0.12` annual rate has `startDate` `2027-12-31`, `balanceAnchorDate` `2027-12-31`, and `maturityDate` `2028-01-02`
- **THEN** `2027-12-31` accrues `0`, `2028-01-01` and `2028-01-02` each accrue `1,000,000 * 0.12 / 366`, and `2028-01-03` accrues `0`

#### Scenario: Start-of-day anchor accrues full month without retroactive pre-anchor interest

- **WHEN** a deposit has `balanceAnchorDate` `2026-10-01` and `calculationAnchorDate` `2026-10-01`, or a mid-month `balanceAnchorDate` `2026-10-15`
- **THEN** the `2026-10-01` anchored deposit accrues all `31` days of October (`2026-10-01`..`2026-10-31`), and the `2026-10-15` anchored deposit starts with `0` accrued interest and accrues only `2026-10-15`..`2026-10-31`

### Requirement: Payout Schedules, Maturity Payout, and Sub-Minor Carry-Over

The engine SHALL support `first_day_of_month`, `last_day_of_month`, `day_of_month` (`1..31` clamped to month length), and `at_maturity` (term deposits only), paying out remaining accrued interest on `maturityDate` before marking the deposit matured. For non-maturity `first_day_of_month` payouts on `daily_balance`, Phase 2 settles interest accrued prior to that day while day 1's opening-balance accrual enters the new month's period after Phase 2. When `unroundedAccrued` is `0` or rounds to `0` minor units, no payout event is emitted and any positive sub-minor-unit remainder carries over to the next payout.

#### Scenario: Mid-month maturity with periodic monthly payout schedule

- **WHEN** a term deposit with a `last_day_of_month` payout schedule matures on `2027-05-15`
- **THEN** regular monthly payouts occur on month-end dates through `2027-04-30`, and a final payout of interest accrued from `2027-05-01` through `2027-05-15` is emitted on `2027-05-15`

#### Scenario: Sub-minor-unit accrual carries over without emitting zero payout

- **WHEN** a scheduled payout date is reached with `unroundedAccrued` equal to `0` or `0.004` RUB (which rounds to `0.00` RUB)
- **THEN** no payout event is emitted, balances remain unchanged, and `0.004` remains in `unroundedAccrued` for the next payout period

### Requirement: Savings Account Accrual Basis

A savings account SHALL support `daily_balance` (any monthly payout schedule) and `min_monthly_balance` (MUST use `first_day_of_month`, rejecting other schedules with `RangeError`). On `first_day_of_month`, `min_monthly_balance` settles the prior month using `minBalance * annualRate * (activeDaysInMonth / daysInYear(year))` (counting only in-window active days toward `totalAccrued` when spanning roll-forward) and initializes the new month's `minBalance` after Phase 3 (`payout_routing`). Phase 5 inflows on day 1 and all inflows on days `2..31` do not raise `minBalance`; outflows lower it for the full month.

#### Scenario: Capitalized and first-day transfers enter new month minimum balance

- **WHEN** a `min_monthly_balance` savings account with `50,000` RUB pays out October interest on `2026-11-01` with `capitalize` (`+500` RUB) and receives a `first_day_of_month` deposit transfer (`+10,000` RUB) on `2026-11-01`
- **THEN** November's opening and initial minimum balance becomes `60,500` RUB

#### Scenario: Mid-month inflow does not raise minimum balance while outflow lowers it

- **WHEN** a `min_monthly_balance` savings account starts October with `50,000` RUB, receives a `10,000` RUB transfer on `2026-10-15`, and experiences an outflow of `25,000` RUB on `2026-10-20`
- **THEN** the `2026-10-15` transfer does not raise October's minimum balance, and the `2026-10-20` outflow lowers October's minimum balance to `35,000` RUB for the full month

### Requirement: Deterministic Intraday Event Ordering

For each simulated calendar day, the engine SHALL execute phases in strict order: `daily_accrual`, `interest_payout`, `payout_routing`, `maturity_transition` (marking matured deposits before invoking `onMaturityTransition`), `scheduled_cash_flow`, and `tax_and_expense_outflow`, with deterministic instrument ordering independent of input array order and uniform `creditBalance`/`debitBalance` hook helpers.

#### Scenario: Routed payout begins accruing on the following calendar day

- **WHEN** a deposit pays interest on `2026-10-31` routed to a `daily_balance` savings account
- **THEN** `daily_accrual` runs before `payout_routing` on `2026-10-31`, so the credited interest does not accrue on `2026-10-31` and begins accruing on `2026-11-01`

#### Scenario: Permutation invariance across input instrument order

- **WHEN** the same set of instruments is passed to the engine in two different array permutations
- **THEN** both runs produce identical per-instrument balances, payout events, and warnings

### Requirement: Cross-Instrument Interest Routing, Validation, and Runtime Fallbacks

The engine SHALL support `capitalize`, `transfer`, and `withdraw` routing, validate routing graphs for cycles, missing targets, `replenishable: false` targets, and cross-currency transfers, and pre-detect cycles in the engine runner. At runtime, any invalid, cyclic, dormant (`payoutDate < target.startDate`), or matured (`term_deposit` with `target.maturityDate <= payoutDate`) target falls back to `withdraw` with a structured warning.

#### Scenario: Static validation detects routing cycles, non-replenishable targets, and currency mismatches

- **WHEN** validation inspects instruments with a cycle (`A -> B -> A`), a transfer target with `replenishable: false`, a missing target ID, or a cross-currency target (`USD -> RUB`)
- **THEN** validation returns structured errors identifying each offending source and target instrument without running a broken transfer

#### Scenario: Runtime fallback on matured, same-day maturing, dormant, or cyclic targets

- **WHEN** a source pays out on `2026-12-31` to a target deposit maturing on `2026-12-31` (or already matured), a dormant future instrument, or a cyclic target
- **THEN** the engine falls back to `withdraw` for that payout, does not credit the target, and records a structured routing-fallback warning

### Requirement: Balance Anchor Roll-Forward and Bounded Horizons

When an instrument has `balanceAnchorDate < calculationAnchorDate`, the engine SHALL roll it forward from `min(balanceAnchorDate)` through `calculationAnchorDate - 1` without crediting routing targets on `payoutDate < target.balanceAnchorDate`. Both the roll-forward span and the half-open projection window `[calculationAnchorDate, addMonths(calculationAnchorDate, horizonMonths))` MUST be bounded to `1..120` months (`<= 120` months prior for roll-forward), throwing `RangeError` otherwise.

#### Scenario: Rolling forward without double-crediting an already-anchored savings account

- **WHEN** a deposit has `balanceAnchorDate` `2026-09-01` routing payouts to a savings account anchored on `2026-10-01` with `calculationAnchorDate` `2026-10-01`
- **THEN** the deposit's `2026-09-30` payout is not added to the savings account (`2026-09-30 < 2026-10-01`), whereas a `first_day_of_month` payout on `2026-10-01` (`2026-10-01 >= 2026-10-01`) is credited normally

#### Scenario: Rejecting out-of-bounds projection horizon or roll-forward span

- **WHEN** the engine is invoked with `horizonMonths` equal to `0` or `121`, or an instrument with `balanceAnchorDate` more than `120` months before `calculationAnchorDate`
- **THEN** the engine rejects the input with a `RangeError`

### Requirement: Projection Output Contract and Roll-Forward Isolation

The projection result SHALL return per-instrument final states, monthly snapshots at each calendar month-end inside `[calculationAnchorDate, endDate)` (plus the final simulated day if mid-month), and projection-window-only `payoutEvents`, totals (`totalAccrued`, `totalPaid`, `totalRouted`, `totalWithdrawn`), and `warnings`, excluding historical roll-forward events prior to `calculationAnchorDate`.

#### Scenario: Roll-forward historical payouts are excluded from projected totals

- **WHEN** a deposit with `balanceAnchorDate` `2026-09-01` rolls forward through `2026-09-30` (emitting a historical payout on `2026-09-30`) into a `1`-month projection starting `2026-10-01`
- **THEN** the projection result contains only events and accrued/paid totals from `[2026-10-01, 2026-11-01)`, while the deposit's opening balance on `2026-10-01` reflects the rolled-forward state
