# Product Overview

> [!NOTE]
> This document defines what Mitavel is and how its financial domain works. See [architecture.md](./architecture.md) for technical stack and boundaries, and [roadmap.md](./roadmap.md) for delivery sequence and MVP scope. Implemented behavior and detailed requirements live in `openspec/specs/` as changes are specified and archived.

## 1. Vision & Philosophy

Mitavel is a local-first compound interest calculator and portfolio projection planner focused on fixed-income and monthly-yield instruments (term deposits, savings accounts, and similar yield-bearing instruments).

- **Simulator-first, not an accounting ledger**: There is no manual transaction journal or payout confirmation workflow. The user maintains the current state of their instruments, cash-flow rules, and future plans; any edit immediately recalculates the entire projection.
- **Automated routine mechanics**: Interest accruals, monthly compounding, cross-instrument interest routing, and scheduled rollovers run automatically according to each instrument's rules.
- **Force balance override**: Users can manually override the current balance of any instrument at any time (with a balance anchor date) to realign the model with real-world statements and trigger an instant recalculation.
- **What-if exploration & revert to last saved state**: Users can freely experiment with changes (rates, balances, rollovers, contributions, assumptions) to see live recalculated results, and at any time either save the working draft as the new baseline or revert back to the last saved state.

## 2. Core Domain Concepts

### Portfolio Snapshot & Draft/Baseline State

The portfolio state consists of active and planned instruments, recurring or one-off cash-flow rules, global calculation settings (tax, inflation, expenses, FX rates), the calculation anchor date, and a bounded configurable projection horizon (e.g., up to 10 years) to keep live recalculation responsive.

- **Working Draft vs Saved Baseline**: Edits modify an active working draft with instant projection updates. Both the working draft and the saved baseline are persisted across app restarts and browser reloads so users can resume an unfinished what-if experiment, explicitly commit it as the new baseline, or discard changes and revert to the last saved state.
- **Anchor Date Semantics**: `calculationAnchorDate` sets the projection start and reference date. When an instrument's `balanceAnchorDate` is earlier than `calculationAnchorDate`, the engine rolls its balance forward to `calculationAnchorDate` using that instrument's accrual and payout rules before running the projection.

### Instrument

Each instrument in the portfolio has an explicit type and capability flags rather than being treated as a generic bucket:

- **Kinds**:
  - **Term Deposit**: Fixed maturity date and rate, with a defined maturity action.
  - **Savings Account**: Open-ended / perpetual instrument with variable/editable rate.
  - **Planned Instrument**: Scheduled to open on a future date, standalone or linked as a successor to a maturing deposit.
- **Core Properties**: Name / institution label, current balance + balance anchor date, annual interest rate, start date, maturity date (if fixed-term), currency.
- **Capability Flags**:
  - `replenishable` (boolean): Whether personal contributions or incoming transfers can be added.
  - `partialWithdrawalAllowed` (boolean): Whether funds can be withdrawn before maturity without closing the instrument.
- **Accrual & Payout Rules**:
  - Calendar day-count basis: `actual/365` (and `actual/366` in leap years) over timezone-free calendar dates (`YYYY-MM-DD`), with opening date excluded and closing/maturity date included.
  - Payout schedule: first day of month, last day of month, specific day of month, or at maturity.
  - Savings account accrual basis: daily balance vs minimum monthly balance (mid-month or month-end incoming payouts/top-ups do not raise the current month's minimum balance, while withdrawals/outflows lower it for the full month).
  - Deterministic intraday event order: daily accrual -> interest payout -> cross-instrument payout routing -> maturity/rollover transitions -> scheduled cash flows -> tax/expense outflows.
- **Interest Payout Routing**:
  - Capitalize back into the same instrument.
  - Transfer into another portfolio instrument (e.g., funneling deposit payouts into a compounding savings account).
  - Withdraw externally (excluded from further compounding).
  - Routing validation & fallback: circular routing and routing into non-replenishable instruments (`replenishable: false`) are disallowed in UI validation; if a target instrument closes early or is deleted, the engine safely falls back to external/idle routing.
- **Maturity Action** (for fixed-term instruments):
  - Roll over into a planned successor instrument (full principal or custom amount, adding onto any optional opening deposit on the successor).
  - Transfer principal to another portfolio instrument.
  - Withdraw externally / leave idle (debits the matured instrument to `0` and tracks the balance as cumulative idle capital so total portfolio capital does not drop on maturity).

### Currencies & FX Rates

- Instruments can be denominated in different currencies (`RUB` and `USD` initially, backed by an extensible currency registry so new currencies can be added cleanly).
- Portfolio-level totals aggregate into a user-selected display currency using editable manual FX rates (offline-first, with no external API dependency).

### Localization

- English (`en`) is the default language, with Russian (`ru`) supported alongside it and an extensible structure for adding more languages later.

### Cash Flow Rules

- **Recurring Contributions**: Regular personal savings (amount, cadence, start/end dates) routed to a target replenishable instrument.
- **One-Off Adjustments**: Scheduled top-ups or withdrawals on specific dates.

### Planned Transitions & Impact Analysis

- Automatic visibility of upcoming deposit maturities and resulting income changes, with direct deep-linking from Overview's Upcoming Maturities into the focused maturity event and before/after rollover delta comparison.
- Instant delta calculation showing:
  - How much monthly and annual passive income drops when a deposit expires without replacement.
  - How much income changes when a planned successor deposit (typically at a different rate or term) is scheduled after maturity.

### Projection Clarity & Yield Metrics

- **Invested Capital vs Earned Interest**: Projections separate user-invested principal (`openingCapital + netContributions`, where `netContributions = contributions - withdrawals`) from earned interest (`interest.accrued` and `interest.paid`), ensuring personal contributions are never conflated with portfolio earnings.
- **`Accrued` vs `Paid` Monthly Income**: Monthly income views expose an explicit `Accrued` / `Paid` toggle so `at_maturity` and `first_day_of_month` payout timing differences remain transparent.
- **Effective Portfolio Yield (`Nominal -> After-Tax -> Real`)**: Active-balance-weighted nominal yield (`weightedAverageRate`, per currency and in display currency) feeds an exact Fisher effective yield readout (`(1 + baseRate) / (1 + inflationRate) - 1`) reflecting active tax and `Off` / `Official` / `Personal` inflation modifiers, including explicitly signed negative real yield when tax and inflation exceed nominal returns.

## 3. Canonical Reference Scenario

The following synthetic, anonymized portfolio serves as the canonical acceptance test scenario for the simulation engine:

- **Global Parameters**: `calculationAnchorDate: 2026-10-01`, projection horizon `18 months` (`2026-10-01` to `2028-04-01`), `displayCurrency: RUB`, manual FX rate `1 USD = 90 RUB`.
- **Bank A Deposit**: 1,000,000 RUB (`balanceAnchorDate: 2026-10-01`), 12.5% p.a., matures `2027-04-30`, payout on the last day of each month -> interest routed to Bank E Savings Account, maturity action: withdraw externally / leave idle.
- **Bank B Deposit**: 1,000,000 RUB (`balanceAnchorDate: 2026-10-01`), 13.0% p.a., matures `2027-05-15`, payout on the last day of each month -> interest routed to Bank E Savings Account, maturity action: withdraw externally / leave idle.
- **Bank C Deposit**: 1,000,000 RUB (`balanceAnchorDate: 2026-10-01`), 13.2% p.a., matures `2026-12-31`, payout on the last day of each month -> interest routed to Bank E Savings Account.
  - **Planned Successor**: After `2026-12-31`, roll over principal into `Bank C Rollover Deposit` (`startDate: 2026-12-31`, `balanceAnchorDate: 2026-12-31`, `balance: 0`, `maturityDate: 2027-09-30`, `replenishable: false`, `partialWithdrawalAllowed: false`) at 10.5% p.a. for 9 months, payout on the last day of each month -> interest routed to Bank E Savings Account, maturity action: withdraw externally / leave idle.
- **Bank D Deposit**: 1,000,000 RUB (`balanceAnchorDate: 2026-10-01`), 12.0% p.a., matures `2027-11-10`, payout on the first day of each month -> interest routed to Bank E Savings Account, maturity action: withdraw externally / leave idle.
- **Bank E Savings Account**: 50,000 RUB (`balanceAnchorDate: 2026-10-01`), 12.2% p.a., perpetual, daily balance accrual basis, payout on the first day of each month, self-compounding, receives all interest payouts from the deposits above.
- **Bank F USD Deposit**: 5,000 USD (`balanceAnchorDate: 2026-10-01`), 4.5% p.a., matures `2027-06-30`, payout on the last day of each month, self-compounding, maturity action: withdraw externally / leave idle (exercises multi-currency aggregation).

## 4. Calculation Modes & Live Previews

Calculation modes are designed as **composable view modifiers** (orthogonal toggles rather than mutually exclusive modes). Toggling any modifier displays a live preview delta showing how projected monthly income, annual yield, and final capital change compared to the baseline.

### Core Modes (MVP)

- **Nominal (Pre-Tax)**: Gross compound projection with no tax or inflation deductions.
- **After-Tax (Configurable Universal Tax Engine)**: Country-agnostic tax engine with optional country presets (e.g., central-bank-rate exemption + progressive brackets, flat withholding tax, tax-free) and full user customization of rates, exemption formulas, thresholds, brackets, and tax payment timing (withheld on payout vs annual calendar-year lump-sum settlement based on payout-date FX conversion to tax currency). Tax deductions respect instrument withdrawal constraints (`partialWithdrawalAllowed: false` on fixed-term deposits) by drawing from liquid/yielding sources or reporting uncovered tax obligations explicitly.
- **Inflation-Adjusted (Official & Personal/Real Inflation)**: Expresses projected capital and passive income in today's purchasing power. Supports separate editable default rates for official inflation and personal/real inflation in Settings, and Overview exposes a direct 3-state `Off` / `Official` / `Personal` selector for one-click comparison of official vs personal/real purchasing power. In MVP, a single portfolio-level inflation rate measures purchasing power in the user's display/spending currency alongside manual static FX rates.
- **Monthly Expenses Overlay**: User enters an average monthly living expense amount (optionally indexed by inflation) managed via Expense Coverage / Settings and toggleable as a reference line on the Monthly income projection to display expense coverage percentage, net monthly surplus/shortfall, financial independence crossover date, and optional spend-from-yield drawdown behavior. Drawdowns pull only from available yield and liquid accounts (never violating `partialWithdrawalAllowed: false` on fixed-term deposits) and report any uncovered shortfall explicitly.

### Additional Analysis Modes (Post-MVP)

- **Reinvestment Impact (Compounding vs Simple)**: Isolates the pure extra gain generated by reinvestment/compounding versus withdrawing all interest.
- **Rate Sensitivity / Stress Test**: Global rate shift (e.g., `-2%` / `-4%`) applied to open-ended accounts and future rollovers to stress-test income against rate cuts.
- **Target Income / Capital Reverse Calculator**: Computes time-to-goal or required additional monthly savings to reach a target monthly passive income (optionally in real after-tax terms).
