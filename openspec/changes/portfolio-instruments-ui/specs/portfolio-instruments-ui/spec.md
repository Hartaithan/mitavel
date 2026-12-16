# Spec Delta

## Purpose

Provides the Portfolio screen instrument management experience, enabling users to inspect summary metrics, filter and search instruments, create/edit/delete term deposits, savings accounts, and planned instruments with full domain and routing validation, and apply force balance overrides directly on the persisted working draft.

## ADDED Requirements

### Requirement: Portfolio Summary Metrics

The Portfolio screen SHALL compute and display live summary metrics from `workingDraft` anchored at `calculationAnchorDate` in the active `displayCurrency`, including total active capital, monthly passive income run rate, active-balance-weighted nominal annual yield (with per-currency breakdown when multiple currencies are active), and idle capital (`0%`).

#### Scenario: Rendering summary metrics for a multi-currency portfolio

- **WHEN** `workingDraft` contains active RUB term deposits (`Bank A` - `Bank D`), an active RUB savings account (`Bank E`), a planned RUB rollover deposit (`Bank C Rollover Deposit`), and an active USD deposit (`Bank F USD Deposit`) with `displayCurrency: "RUB"` and `1 USD = 90 RUB`
- **THEN** the summary displays the active capital and monthly run rate aggregated in RUB, the weighted nominal yield in RUB alongside per-currency RUB and USD weighted rates, the active and planned instrument counts, and the current idle capital at `calculationAnchorDate`

#### Scenario: Updating summary metrics immediately after a draft edit

- **WHEN** the user adds, edits, deletes, or overrides the balance of an instrument in `workingDraft`
- **THEN** the summary metrics recalculate immediately from the updated `workingDraft` without modifying `savedBaseline`

### Requirement: Instrument Type Filtering and Search

The Portfolio screen SHALL partition instruments into `All`, `Deposits` (`term_deposit` with `startDate <= calculationAnchorDate`, including already-matured deposits with `maturityDate < calculationAnchorDate`), `Savings` (`savings_account` with `startDate <= calculationAnchorDate`), and `Planned` (`startDate > calculationAnchorDate`) with live counts, ordered stably as `Active -> Planned -> Matured`, combined with case-insensitive search across name, currency, routing, and type label.

#### Scenario: Filtering by instrument type and search query

- **WHEN** the user selects the `Deposits` filter and enters `"USD"` in the search input
- **THEN** only active term deposits matching `"USD"` (such as `Bank F USD Deposit`) remain visible, while filter counts continue to reflect the full portfolio breakdown

#### Scenario: Recovering from an empty filter or search result

- **WHEN** the active type filter and search query match zero instruments in a non-empty portfolio
- **THEN** the screen displays a no-matches notice with a `Clear filters` action that resets the filter to `All` and clears the search query

### Requirement: Instrument Card Metadata and Actions

Each instrument card SHALL display the instrument name (or localized fallback), kind or planned status, annual rate, lifecycle date (`Matures`, `Matured`, `Starts`, or `Perpetual`), native balance (plus display-currency equivalent and manual FX rate for foreign currencies), live monthly yield, routing/payout/accrual summary, anchor date, active capability indicators, and `Edit` action (plus `Override` for active non-matured instruments only).

#### Scenario: Displaying a foreign-currency active term deposit

- **WHEN** `Bank F USD Deposit` (5,000 USD, 4.5% p.a., `displayCurrency: "RUB"`, `1 USD = 90 RUB`) is rendered in the instrument list
- **THEN** the card displays the native USD balance, the converted RUB equivalent referencing the active manual FX rate, the monthly yield, its payout and routing summary, and both `Override` and `Edit` actions

#### Scenario: Displaying a planned future-starting instrument

- **WHEN** `Bank C Rollover Deposit` (`startDate > calculationAnchorDate`) is rendered in the instrument list
- **THEN** the card displays the `Planned` badge and `Starts <date>` metadata, and exposes the `Edit` action without the `Override` action

#### Scenario: Displaying an already-matured term deposit

- **WHEN** a term deposit with `maturityDate < calculationAnchorDate` is rendered in the instrument list (while `maturityDate === calculationAnchorDate` remains active)
- **THEN** the card displays `Matured <date>` metadata, appears under `All` and `Deposits` without counting toward the summary's active instrument count, and exposes `Edit` without `Override`

### Requirement: Create and Edit Instrument Form

The Portfolio screen SHALL provide a two-layer Add/Edit Instrument form with always-visible primary fields (mode `Term Deposit` / `Savings` / `Planned` with underlying kind selection in `Planned` mode, optional name, currency, balance, annual rate percentage, balance anchor date, and start/maturity dates) and a collapsible `Payouts & Rules` section showing a compact summary when collapsed, writing validated results to `workingDraft` via `addInstrument` or `updateInstrument`.

#### Scenario: Creating a new active term deposit with smart defaults

- **WHEN** the user opens `Add Instrument`, keeps `Term Deposit` selected, enters a balance, annual rate, start date, and maturity date (leaving `name` optional), and submits without expanding `Payouts & Rules`
- **THEN** the instrument is created in `workingDraft` with valid default payout schedule, interest routing, maturity action, and capabilities (storing blank `name` as `undefined`), `savedBaseline` remains unchanged, and the modal closes

#### Scenario: Creating a planned future-starting instrument and synchronizing mode with startDate

- **WHEN** the user selects `Planned` in `Add Instrument` (choosing `Term Deposit` or `Savings` as the underlying kind) and picks a `startDate` after `calculationAnchorDate`, or manually picks a future `startDate` while in `Term Deposit` or `Savings` mode
- **THEN** the form synchronizes to `Planned` mode with `balanceAnchorDate` equal to `startDate` (and advances `maturityDate` by 6 months if `maturityDate <= startDate`), preserves previously entered dates and Edit-mode balance when toggling modes, and restores active dates when switching back from `Planned`

#### Scenario: Protecting unsaved form edits and delete confirmation on dismiss

- **WHEN** the user presses `Escape`, taps the modal backdrop, or presses the Android hardware Back button while delete confirmation is open, or while the Add/Edit form has unsaved edits
- **THEN** dismissing closes only the delete confirmation first if open, and prompts or guards against accidental loss of unsaved form edits before closing the sheet

#### Scenario: Editing an existing instrument including kind conversion

- **WHEN** the user opens `Edit` on an existing instrument, modifies its annual rate or switches its type with valid fields, and saves
- **THEN** `updateInstrument` replaces the instrument by `id` in `workingDraft` and live metrics update immediately

### Requirement: Instrument Domain, Date, and Calendar Validation

The Add/Edit Instrument form SHALL use calendar date picking producing timezone-free ISO calendar dates (`YYYY-MM-DD`), enforce all simulation-engine numeric (finite non-negative balance and finite annual rate within `0..1000%`), date (including `balanceAnchorDate` within 120 months before `calculationAnchorDate`), and accrual-basis invariants before saving, and display inline field validation errors without mutating `workingDraft` when validation fails.

#### Scenario: Rejecting invalid dates and negative values

- **WHEN** the user submits a term deposit with `maturityDate <= startDate`, an active instrument with `balanceAnchorDate > calculationAnchorDate`, `balanceAnchorDate < startDate`, or `balanceAnchorDate` more than 120 months before `calculationAnchorDate`, a future-starting instrument with `balanceAnchorDate !== startDate`, or a negative, non-numeric, or out-of-range (`> 1000%`) annual rate or balance
- **THEN** submission is blocked, inline localized validation messages explain the invalid fields, and `workingDraft` is not mutated

#### Scenario: Enforcing minimum monthly balance payout pairing

- **WHEN** the user selects `min_monthly_balance` as the accrual basis on a savings account
- **THEN** the payout schedule is enforced as `first_day_of_month` so the resulting instrument never violates engine accrual invariants

#### Scenario: Validating specific day-of-month payout schedule

- **WHEN** the user selects `day_of_month` as the payout schedule
- **THEN** the form requires an integer payout day between `1` and `31` and blocks submission with an inline error if out of range

### Requirement: Interest Routing and Maturity Action Validation

The Add/Edit Instrument form SHALL support configuring `capitalize`, `transfer`, and `withdraw` interest routing and (for term deposits) `withdraw`, `transfer`, and `rollover` (with optional positive custom amount) maturity actions, filtering selectable targets to compatible instruments and blocking submission with inline errors on any `validateInterestRouting` or `validateMaturityActions` violation.

#### Scenario: Preventing circular or non-replenishable interest routing

- **WHEN** the user configures `transfer` interest routing targeting a non-replenishable instrument, a different-currency instrument, the instrument itself, or a target that would create a multi-hop routing cycle (such as `A -> B -> A`)
- **THEN** incompatible targets are excluded or flagged, submission is blocked with an inline validation error, and `workingDraft` is not mutated

#### Scenario: Validating rollover and transfer maturity actions

- **WHEN** the user configures a term deposit maturity action as `rollover` targeting an instrument whose `startDate` does not equal the source `maturityDate`, or enters a zero/negative custom rollover amount, or configures `transfer` targeting a non-replenishable or unavailable instrument on `maturityDate`
- **THEN** submission is blocked with an inline validation error describing the constraint

#### Scenario: Blocking edits that break dependent instruments or cash-flow rules

- **WHEN** the user edits an existing instrument (such as disabling `replenishable`, disabling `partialWithdrawalAllowed`, changing `currency`, or shifting `startDate`) in a way that violates another instrument's `interestRouting`, `maturityAction`, or a `cashFlowRule` targeting it
- **THEN** submission is blocked, a form-level validation banner names the affected dependent instrument or cash-flow rule, and `workingDraft` is not mutated

#### Scenario: Allowing edits to unrelated instruments when pre-existing dangling links exist

- **WHEN** another instrument in `workingDraft` already holds a dangling routing target from a previously deleted instrument, and the user edits an unrelated instrument validly
- **THEN** validation scopes cross-instrument checks to errors involving the edited instrument so saving the unrelated instrument succeeds

### Requirement: Delete Instrument with Reference Awareness

The Edit Instrument flow SHALL allow removing an existing instrument from `workingDraft` after explicit confirmation, warning the user when other instruments or cash-flow rules reference the deleted instrument via interest routing, maturity actions, or cash-flow targets.

#### Scenario: Confirming deletion of a referenced instrument

- **WHEN** the user initiates `Delete` on `Bank E Savings Account` while deposits route interest to it or cash-flow rules target it, and confirms deletion
- **THEN** the confirmation prompt warns that dependent routing, maturity, or cash-flow links will lose their target (falling back safely in the engine without cascading deletion), and upon confirmation `removeInstrument` removes the instrument from `workingDraft` while leaving `savedBaseline` untouched

### Requirement: Force Balance Override with Reconciliation Delta

The Portfolio screen SHALL provide a Force Balance Override flow for active non-matured instruments that previews the simulated balance and reconciliation delta on the chosen `balanceAnchorDate` (or a neutral/approximate notice when unavailable or partial), enforces engine anchor date bounds (`startDate <= balanceAnchorDate <= calculationAnchorDate`, within 120 months before `calculationAnchorDate`), and commits via `overrideInstrumentBalance`.

#### Scenario: Previewing and applying a force balance override

- **WHEN** the user opens `Override` on `Bank E Savings Account`, selects a valid `balanceAnchorDate >= instrument.balanceAnchorDate`, and enters an actual balance `2,500 RUB` higher than the engine-calculated balance on that date
- **THEN** the preview displays the calculated balance on that date, the entered actual balance, and a signed positive reconciliation delta (`+2,500`), and submitting updates only `balance` and `balanceAnchorDate` in `workingDraft` while leaving `savedBaseline` unchanged

#### Scenario: Warning when incoming sources have newer balance anchor dates

- **WHEN** the user selects a `balanceAnchorDate` for `Bank E Savings Account` that is earlier than the `balanceAnchorDate` of an active deposit routing interest into `Bank E`
- **THEN** the preview computes an approximate simulated balance excluding that newer-anchored source and displays an explicit warning naming the excluded source(s)

#### Scenario: Selecting an override date earlier than the current balance anchor date

- **WHEN** the user selects a valid `balanceAnchorDate` between `startDate` and the instrument's current `balanceAnchorDate`
- **THEN** the preview hides the reconciliation delta and displays a neutral notice that no engine-calculated balance is available prior to the current anchor date, while still allowing the user to apply the override

#### Scenario: Rejecting out-of-bounds override inputs

- **WHEN** the user enters a negative or non-numeric actual balance or selects a `balanceAnchorDate` before `startDate`, after `calculationAnchorDate`, or more than 120 months before `calculationAnchorDate`
- **THEN** submission is blocked with an inline validation error and `workingDraft` is not mutated

### Requirement: Transient Action Feedback

The Portfolio screen SHALL trigger localized transient toast notifications via the shared cross-platform `toast` facade (`sonner-native` on iOS/Android, `sonner` on Web) when an instrument is created, updated, deleted, or has its balance force-overridden, and SHALL surface an error toast only if an unexpected store failure occurs while keeping validation failures inline.

#### Scenario: Showing success toast after committing an instrument mutation

- **WHEN** the user successfully creates, updates, or deletes an instrument, or applies a force balance override on `workingDraft`
- **THEN** a localized success toast is emitted via `toast.success` confirming the action on `workingDraft` while the modal closes

#### Scenario: Keeping validation failures inline without emitting success toasts

- **WHEN** form submission or balance override fails inline validation
- **THEN** validation errors render inline in the sheet, `workingDraft` is not mutated, and no success toast is emitted

### Requirement: Localization and Empty Portfolio Fallback

All Portfolio labels, badges, summaries, date pickers, and validation errors SHALL render in the active application locale (`en` or `ru`) with locale-aware currency, rate, and calendar date formatting, and an empty portfolio SHALL display a usable fallback with an `Add Instrument` action.

#### Scenario: Rendering Portfolio UI in Russian locale

- **WHEN** the application locale is switched to `ru`
- **THEN** all Portfolio headings, filter pills, instrument metadata, form labels, date formats, and validation messages render in Russian without clipping numeric columns

#### Scenario: Rendering an empty portfolio before onboarding polish

- **WHEN** `workingDraft.instruments` is empty
- **THEN** the Portfolio screen displays zeroed summary metrics and a clear empty fallback prompt with an `Add Instrument` button that opens the Add Instrument form
