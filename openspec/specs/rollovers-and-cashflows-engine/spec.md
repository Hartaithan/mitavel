# rollovers-and-cashflows-engine Specification

## Purpose

Extends the pure TypeScript simulation engine with fixed-term deposit maturity actions (planned successor rollovers, principal transfers, and external withdrawals), recurring and one-off cash-flow rules, offline multi-currency portfolio aggregation into display currency, canonical reference scenario verification, and live-recalculation performance benchmarks.

## Requirements

### Requirement: Maturity Action Execution and Planned Successor Rollover

Fixed-term deposits SHALL support an optional maturity action (`rollover`, `transfer`, or `withdraw`, defaulting to `withdraw`) executed in Phase 4 (`maturity_transition`) after final maturity payout and routing. Non-zero balances debit to `0`, moving full or custom principal (`> 0`, else `RangeError`) to a successor (`term_deposit` or `savings_account`, adding onto any opening balance) or transfer target, recording any remainder as idle/withdrawn, and skipping events when balance is `0`.

#### Scenario: Full-principal rollover with optional opening addition into a planned successor

- **WHEN** a `1,000,000` RUB deposit matures on `2026-12-31` with a `rollover` action targeting a planned successor (`startDate: 2026-12-31`, `balance: 200,000`, `replenishable: false`, `maturityDate: 2027-09-30`)
- **THEN** on `2026-12-31` Phase 4 debits the maturing deposit to `0`, adds `1,000,000` RUB to the successor's `200,000` RUB opening addition (total `1,200,000` RUB) despite `replenishable: false`, records a `rollover` maturity event, and the successor begins accruing on `2027-01-01`

#### Scenario: Multiple deposits rolling over into one successor on the same date

- **WHEN** two deposits (`dep-a` with `600,000` RUB and `dep-b` with `400,000` RUB) both mature on `2026-12-31` with `rollover` targeting the same planned successor (`balance: 0`, `startDate: 2026-12-31`)
- **THEN** Phase 4 processes them in deterministic lexical source ID order, crediting `1,000,000` RUB total to the successor and recording two maturity events

#### Scenario: Custom-amount rollover with remainder, clamping, and zero-balance maturity

- **WHEN** a `1,000,000` RUB deposit rolls over `700,000` RUB, a `500,000` RUB deposit specifies `800,000` RUB, and a `0` RUB deposit matures
- **THEN** the first credits `700,000` RUB and records `300,000` RUB withdrawn/idle, the second clamps to `500,000` RUB with a structured warning, and the zero-balance deposit emits no maturity event

#### Scenario: Principal transfer and default external withdrawal

- **WHEN** a maturing deposit transfers principal to an active replenishable savings account (including on the 1st of a month for `min_monthly_balance`), or omits `maturityAction`
- **THEN** `transfer` debits the deposit to `0` and credits the target (without raising a `min_monthly_balance` account's current-month `minBalance` because Phase 4 runs after Phase 3), while default `withdraw` debits the deposit to `0` and records the balance as withdrawn/idle

### Requirement: Pre-Anchor Matured Deposits and Maturity Validation

Static validation SHALL skip deposits matured before the reference date and flag missing, self, cross-currency, non-replenishable or date-unavailable `transfer` targets, and `rollover` targets where `startDate !== maturityDate`. At runtime, invalid or unavailable targets fall back to `withdraw` with a warning, and pre-anchor matured deposits skip maturity actions while counting any positive balance in initial idle capital with a warning.

#### Scenario: Static validation reports invalid maturity targets and skips historical sources

- **WHEN** maturity validation inspects active deposits with a missing target, self-target, cross-currency target, non-replenishable or prematurely maturing `transfer` target, or `rollover` target with `startDate !== maturityDate`, alongside a deposit already matured before the reference date
- **THEN** validation returns structured errors for every invalid active deposit and skips the already-matured source

#### Scenario: Runtime fallback on unavailable target and pre-anchor matured deposit handling

- **WHEN** a deposit matures on `2027-04-30` with a `transfer` targeting a same-day-maturing or dormant deposit, and another deposit matured on `2026-09-15` (before `calculationAnchorDate: 2026-10-01`) still carries `100,000` RUB
- **THEN** the `2027-04-30` deposit falls back to `withdraw` with a structured warning, while the `2026-09-15` deposit does not run its maturity action, is excluded from active capital, counts `100,000` RUB in initial idle capital, and emits a `matured_before_anchor_with_balance` warning

### Requirement: Recurring and One-Off Cash Flow Scheduling

The engine SHALL execute scheduled `contribution` and `withdrawal` rules (inheriting the target instrument's currency) in Phase 5 (`scheduled_cash_flow`) for `one_off` dates and `recurring` cadences (`weekly`, `biweekly`, `monthly`, `quarterly`, `annual`) bounded by `startDate` and inclusive optional `endDate`. Calendar-month cadences step by `startMonth + k * step` with clamped `dayOfMonth` (`1..31`, first date `>= startDate`), and same-day flows run contributions before withdrawals by rule ID.

#### Scenario: Monthly, quarterly, and leap-day annual recurring schedules clamp dates and honor inclusive endDate

- **WHEN** a monthly rule starts `2026-01-31` (`dayOfMonth: 31`, `endDate: 2026-04-30`), a quarterly rule starts `2026-01-20` (`dayOfMonth: 5`), and an annual rule starts `2028-02-29`
- **THEN** the monthly rule runs on `2026-01-31`, `2026-02-28`, `2026-03-31`, and `2026-04-30`, the quarterly rule first runs on `2026-04-05`, and the annual rule runs on `2028-02-29` and `2029-02-28`

#### Scenario: Same-day contribution executes before withdrawal and affects accrual next day

- **WHEN** a `daily_balance` savings account with `10,000` RUB has both a `5,000` RUB contribution and a `12,000` RUB withdrawal scheduled on `2026-10-15`
- **THEN** Phase 5 applies the `5,000` RUB contribution first (raising balance to `15,000` RUB), then applies the `12,000` RUB withdrawal (leaving `3,000` RUB) without shortfall, and `2026-10-15` interest still reflects the opening `10,000` RUB balance

#### Scenario: Withdrawal lowers min_monthly_balance for the full month

- **WHEN** a `min_monthly_balance` savings account with `50,000` RUB receives a `10,000` RUB contribution on `2026-10-10` and a `20,000` RUB withdrawal on `2026-10-20`
- **THEN** the `2026-10-10` contribution does not raise October's minimum balance above `50,000` RUB, and the `2026-10-20` withdrawal lowers October's minimum balance to `40,000` RUB

### Requirement: Cash Flow Validation, Capability Enforcement, and Shortfall Handling

Input validation MUST reject duplicate rule IDs, invalid dates, non-positive amounts, invalid cadences, `dayOfMonth` on `weekly`/`biweekly` or out of `1..31`, and `endDate < startDate` with `RangeError`. Static validation SHALL report missing targets and disallowed capability flags for UI forms. At runtime, flows round to currency minor units, skip missing/inactive/disallowed targets with typed warnings, and clamp excess withdrawals to available balance with a shortfall warning.

#### Scenario: Rejecting malformed rules and reporting static UI validation errors

- **WHEN** inputs contain duplicate rule IDs, `amount: 0`, `dayOfMonth` on a `weekly` rule, or `endDate < startDate`, or static validation checks a contribution targeting a `replenishable: false` deposit or a missing instrument ID
- **THEN** structural input validation throws `RangeError` for the malformed rules, and static validation returns structured errors for the non-replenishable and missing targets

#### Scenario: Enforcing capability flags, missing targets, and withdrawal shortfalls at runtime

- **WHEN** a contribution targets a missing or non-replenishable instrument, a withdrawal targets a `partialWithdrawalAllowed: false` deposit, or a `25,000` RUB withdrawal targets a savings account holding `15,000` RUB
- **THEN** the invalid rules are skipped with typed warnings leaving balances unchanged, and the `25,000` RUB withdrawal debits `15,000` RUB (leaving `0` RUB) while emitting a shortfall warning with requested and applied amounts

### Requirement: Roll-Forward Guard and Projection-Window Isolation for Maturity and Cash Flows

During balance-anchor roll-forward (`date < calculationAnchorDate`), maturity actions and cash-flow rules SHALL mutate an instrument only when `date >= instrument.balanceAnchorDate` (silently skipping `one_off` rules dated before the target's `balanceAnchorDate` without warning). Historical roll-forward maturity events, cash-flow events, totals, and warnings MUST be excluded from the returned projection-window output.

#### Scenario: Roll-forward cash flow respects target balanceAnchorDate and stays out of window totals

- **WHEN** a savings account anchored on `2026-10-01` and a deposit anchored on `2026-09-01` run with `calculationAnchorDate: 2026-10-01`, a recurring monthly contribution starting `2026-09-15`, and a one-off contribution on `2026-09-10`
- **THEN** both pre-`2026-10-01` flows are skipped without warning, the `2026-10-15` contribution is applied and recorded, and no pre-`2026-10-01` events or warnings appear in the projection result

### Requirement: Multi-Currency Portfolio Aggregation, Idle Capital, and Income Series

The projection SHALL return `openingSnapshot` (after roll-forward), monthly snapshots, and totals per currency and in `displayCurrency` (manual FX, minor-unit rounding). Snapshots SHALL report `activeBalance`, `cumulativeIdleCapital`, `totalCapital`, `cumulativeInterestWithdrawn`, `monthlyRunRate`, `weightedAverageRate`, `monthlyPaidInterest`, and `monthlyAccruedInterest`; totals SHALL separate `principal` (`openingCapital`, `netContributions`, `investedCapital`) from `interest`.

#### Scenario: Aggregating RUB and USD instruments and preserving total capital after withdraw maturity

- **WHEN** a portfolio opens with `4,050,000` RUB in RUB instruments and `5,000` USD in a USD deposit (`displayCurrency: "RUB"`, `1 USD = 90 RUB`), and later a `1,000,000` RUB deposit matures with `withdraw`
- **THEN** `openingSnapshot` reports `activeBalance: 4,500,000` RUB, `totalCapital: 4,500,000` RUB, and a balance-weighted `weightedAverageRate` across both native currencies and `displayCurrency`; after the `1,000,000` RUB `withdraw` maturity, `activeBalance` decreases by `1,000,000` RUB while `cumulativeIdleCapital` increases by `1,000,000` RUB so `totalCapital` does not drop, and `weightedAverageRate` reflects only the remaining active instruments (`0` if `activeBalance === 0`)

#### Scenario: Separating own invested capital from earned interest when cash flows are active

- **WHEN** a portfolio opens with `1,000,000` RUB, receives `120,000` RUB in recurring contributions, has `20,000` RUB in withdrawals, and earns `130,000` RUB in accrued interest over the horizon
- **THEN** `totals.principal` reports `openingCapital: 1,000,000`, `netContributions: 100,000`, and `investedCapital: 1,100,000` separately from `totals.interest.accrued` and `totals.interest.paid`, both per currency and converted into `displayCurrency`

#### Scenario: Changing display currency or manual FX rate updates converted totals only

- **WHEN** the same portfolio is projected with `displayCurrency: "USD"` or an updated manual FX rate `1 USD = 100 RUB`
- **THEN** converted display-currency snapshots, `weightedAverageRate`, income series, `principal` totals, and interest totals reflect the selected currency and rate while every instrument's native balance and per-currency breakdown remain unchanged

### Requirement: Canonical Reference Scenario Verification

The simulation engine SHALL accurately simulate the anonymized 18-month canonical reference portfolio (`calculationAnchorDate: 2026-10-01`, `horizonMonths: 18`, `displayCurrency: RUB`, `1 USD = 90 RUB`, Banks A-F plus `Bank C Rollover Deposit` opening `2026-12-31` at `10.5%` p.a. until `2027-09-30` with `balance: 0` and default `withdraw` maturity), matching independently calculated reference checkpoints with deterministic permutation invariance and zero warnings.

#### Scenario: Canonical 18-month portfolio matches independent reference checkpoints with zero warnings

- **WHEN** running the canonical reference portfolio across two different input instrument orderings
- **THEN** both runs produce identical outputs with `0` warnings, `openingSnapshot` total capital equals `4,500,000` RUB, Bank A pays `10,616.44` RUB on `2026-10-31`, Bank C pays `33,271.24` RUB total with a single payout on `2026-12-31` and rolls `1,000,000` RUB into `Bank C Rollover Deposit`, Bank C Rollover pays `8,917.81` RUB on `2027-01-31`, and Bank F pays `19.11` USD on `2026-10-31`

### Requirement: Live-Recalculation Performance Budget

End-to-end portfolio projection execution (including accrual, interest routing, maturity actions, recurring/one-off cash flows, and multi-currency aggregation) SHALL stay within interactive live-recalculation latency budgets for single-run and multi-run batch previews across both 18-month canonical and 120-month multi-instrument workloads, verified via a dedicated benchmark script alongside a non-flaky smoke check in the unit test suite.

#### Scenario: Benchmark script verifies canonical 18-month and maximum 120-month latency budgets

- **WHEN** running the benchmark script on the canonical 18-month portfolio (single run and batch of 5 runs) and on a 120-month 10-instrument portfolio with recurring cash flows
- **THEN** the 18-month single run completes in under `50` ms and the 120-month single run completes in under `250` ms without excessive allocations

### Requirement: Effective Portfolio Yield Calculation Under Active Modifiers

The projection engine SHALL provide a pure deterministic helper (`computeEffectiveYield`) that computes `nominalAnnualRate`, `afterTaxAnnualRate`, and `realAnnualRate` from `nominalAnnualRate`, `afterTaxEnabled`, optional `taxDragRatio` in `[0, 1]`, and `inflationBasis` (`"off"`, `"official"`, or `"personal"`) with non-negative annual inflation rates using the exact Fisher equation `(1 + baseRate) / (1 + inflationRate) - 1`.

#### Scenario: Computing nominal, after-tax, and positive or negative real annual yield

- **WHEN** `computeEffectiveYield` runs with `nominalAnnualRate: 0.12`, `afterTaxEnabled: true`, `taxDragRatio: 0.13`, and `inflationBasis: "official"` (`officialInflationRate: 0.07`), and again with `inflationBasis: "personal"` (`personalInflationRate: 0.14`)
- **THEN** `afterTaxAnnualRate` equals `0.1044` in both cases, the official-inflation run returns a positive `realAnnualRate` equal to `(1 + 0.1044) / (1 + 0.07) - 1`, and the personal-inflation run returns a negative `realAnnualRate` equal to `(1 + 0.1044) / (1 + 0.14) - 1`

#### Scenario: Computing effective yield when tax is disabled or inflation is off

- **WHEN** `computeEffectiveYield` runs with `nominalAnnualRate: 0.12`, `afterTaxEnabled: false`, `taxDragRatio: 0.13`, and `inflationBasis: "official"` (`officialInflationRate: 0.07`), and again with `inflationBasis: "off"`
- **THEN** `afterTaxAnnualRate` equals `0.12` in both runs, the official-inflation run computes `realAnnualRate` from `nominalAnnualRate` as `(1 + 0.12) / (1 + 0.07) - 1`, and the `inflationBasis: "off"` run returns `realAnnualRate === 0.12`

#### Scenario: Rejecting invalid rate inputs

- **WHEN** `computeEffectiveYield` receives a non-finite rate, negative `nominalAnnualRate`, `taxDragRatio` outside `[0, 1]`, or an inflation rate `< 0`
- **THEN** it throws a `RangeError`

### Requirement: Native Projection Entry Point and Engine Version Constant

`src/features/projection-engine/` SHALL export `runNativePortfolioProjection(input)` producing native-currency opening snapshots, monthly snapshots, and events without FX conversion overhead, alongside an integer `PROJECTION_ENGINE_VERSION` constant for read-model cache invalidation.

#### Scenario: Backward-compatible parity with runPortfolioProjection

- **WHEN** `runPortfolioProjection(input)` is called on any valid portfolio input
- **THEN** it delegates to `runNativePortfolioProjection` followed by display-currency aggregation
- **AND** produces byte-for-byte identical outputs to the pre-refactor engine across all existing unit and integration tests.

### Requirement: Elimination of Redundant Hot-Loop and Aggregation Overhead

The projection engine SHALL validate inputs and routing graphs once per projection call, hoist payout-schedule invariant checks out of the daily accrual loop, and group payout/maturity events by `monthKey` in a single pass during monthly snapshot aggregation.

#### Scenario: Reduced latency under canonical and extended benchmarks

- **WHEN** `npm run bench` runs after Phase 1 optimizations
- **THEN** both `canonical-18m` and `extended-120m-10-instruments` remain well below their latency budgets with measurably lower median single-run and batch-of-5 durations.
