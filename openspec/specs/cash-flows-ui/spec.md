# cash-flows-ui Specification

## Purpose

Provides the Portfolio screen cash-flow rule management experience, enabling users to view, create, edit, and delete recurring and one-off contribution and withdrawal rules on the persisted working draft with full simulation-engine schedule and capability validation.

## Requirements

### Requirement: Cash Flow Rules Section and Portfolio Header Summary

The Portfolio screen SHALL display a Cash Flow Rules section after the instrument list on compact screens and alongside it on desktop whenever the portfolio contains at least one instrument or cash-flow rule, exposing the total rule count, `Add Cash Flow` entry points in the section header (and in the Portfolio screen header on wider viewports), and the rule count in the Portfolio header subtitle.

#### Scenario: Rendering Cash Flow Rules section alongside instruments

- **WHEN** `workingDraft` contains active instruments and two cash-flow rules
- **THEN** the Portfolio header subtitle includes the rule count alongside instrument counts, and the Cash Flow Rules section renders after or alongside the instrument list according to the available width with the count and both rule rows

#### Scenario: Rendering empty Cash Flow Rules fallback in a non-empty portfolio

- **WHEN** `workingDraft` contains at least one instrument and zero cash-flow rules
- **THEN** the Cash Flow Rules section displays an empty fallback explaining that no rules are configured yet and provides an `Add Cash Flow` action (or explains when no instruments currently allow contributions or withdrawals)

#### Scenario: Updating Cash Flow Rules and live projections after a draft edit

- **WHEN** the user creates, edits, or deletes a cash-flow rule in `workingDraft`
- **THEN** the Cash Flow Rules section updates immediately, the read model rematerializes the updated projection, and `savedBaseline` remains unchanged

#### Scenario: Search produces no matching instruments

- **WHEN** a user filters all instruments out of the ledger or resizes while viewing a filtered ledger
- **THEN** all rules, their count, target warnings and edit actions remain accessible independently of the filter and the section retains its add entry point

#### Scenario: Only orphaned rules remain

- **WHEN** the last instrument is removed while a cash-flow rule still references it
- **THEN** the instrument fallback offers creation, the header still reports the rule count and the rules section preserves the missing-target warning and access to edit or delete the rule

### Requirement: Cash Flow Rule Row Metadata and Ordering

Each cash-flow rule row SHALL render in deterministic order (recurring rules before one-off rules, then contributions before withdrawals, then by rule label ascending and id ascending) showing direction (`+` contribution or `-` withdrawal), rule label or localized fallback, schedule summary, target instrument name, native-currency signed amount, and an `Edit` action.

#### Scenario: Displaying a recurring monthly contribution rule

- **WHEN** `workingDraft` contains a monthly contribution rule of `25,000` RUB targeting `Bank E Savings Account` starting `2026-10-01`
- **THEN** the row displays the contribution indicator, rule label (or localized fallback if unnamed), recurring cadence and schedule summary, `Bank E Savings Account` as target, signed `+25,000` formatted in `RUB`, and an `Edit` action

#### Scenario: Displaying a one-off withdrawal rule in a foreign currency

- **WHEN** `workingDraft` contains a one-off withdrawal rule of `500` USD on `2027-01-15` targeting a USD instrument while `displayCurrency` is `RUB`
- **THEN** the row displays the withdrawal indicator, the formatted execution date `2027-01-15`, the target instrument name, and a signed negative amount formatted in `USD`

#### Scenario: Displaying a rule with a missing or capability-incompatible target

- **WHEN** a rule in `workingDraft` targets a deleted instrument or an instrument whose capability no longer permits the rule's direction
- **THEN** the row renders without crashing, displays an explicit warning indicator identifying the missing or incompatible target, and retains the `Edit` action so the user can re-target or delete the rule

### Requirement: Create and Edit Cash Flow Rule Form

The Portfolio screen SHALL provide an Add/Edit Cash Flow Rule sheet with direction (`Contribution` / `Withdrawal`), optional rule label, schedule kind (`Recurring` / `One-off`), recurring cadence (`Weekly`, `Biweekly`, `Monthly`, `Quarterly`, `Annual`), amount, target instrument, calendar dates (`date` or `startDate` + optional `endDate`), and optional `dayOfMonth` (`1..31`) for month-based cadences, committing validated rules to `workingDraft`.

#### Scenario: Creating a recurring contribution rule with smart defaults

- **WHEN** the user opens `Add Cash Flow`, keeps `Contribution` and `Recurring` (`Monthly`) selected, enters a positive amount, chooses `Bank E Savings Account`, leaves `name` blank and `endDate` unset, and submits
- **THEN** the rule is added to `workingDraft.cashFlowRules` with `name: undefined`, `schedule.kind: "recurring"`, and `startDate` defaulting to `calculationAnchorDate`, `savedBaseline` remains unchanged, and the sheet closes

#### Scenario: Creating a one-off withdrawal rule

- **WHEN** the user opens `Add Cash Flow`, selects `Withdrawal` and `One-off`, enters a positive amount, picks an eligible instrument and execution date, and submits
- **THEN** the rule is added to `workingDraft.cashFlowRules` with `direction: "withdrawal"` and `schedule: { kind: "one_off", date }`

#### Scenario: Editing an existing rule including schedule kind and direction changes

- **WHEN** the user opens `Edit` on an existing recurring contribution rule, changes its amount, cadence, or switches it to a one-off withdrawal targeting an eligible instrument, and saves
- **THEN** the rule is replaced by `id` in `workingDraft.cashFlowRules` and the list reflects the updated metadata immediately

#### Scenario: Protecting unsaved edits and active confirmation dialogs on dismiss

- **WHEN** the user presses `Escape`, taps the backdrop, or presses the Android hardware Back button while delete confirmation is open, or while the Cash Flow form has unsaved edits
- **THEN** dismissing closes only the open confirmation dialog first, or prompts to discard unsaved form edits before closing the sheet

### Requirement: Target Instrument Capability Filtering and Validation

The Cash Flow Rule form SHALL filter selectable target instruments by rule direction (`replenishable` for contributions; `partialWithdrawalAllowed` for withdrawals), including planned future-starting instruments with the required capability, and SHALL block submission with an inline validation error when no compatible target is selected.

#### Scenario: Filtering targets when switching between Contribution and Withdrawal

- **WHEN** a portfolio contains a deposit with `replenishable: true, partialWithdrawalAllowed: false` and `Bank E Savings Account` with `replenishable: true, partialWithdrawalAllowed: true`, and the user switches direction from `Contribution` to `Withdrawal`
- **THEN** the target picker lists only `Bank E Savings Account` for `Withdrawal`, and if the previously selected deposit is no longer eligible the target selection clears without silently substituting another instrument until the user selects a compatible target

#### Scenario: Re-targeting a rule whose existing target was deleted

- **WHEN** the user opens `Edit` on a rule whose `targetInstrumentId` no longer exists in `workingDraft.instruments` and attempts to submit without choosing a new target
- **THEN** submission is blocked with an inline validation error requiring a valid target instrument, and `workingDraft` is not mutated

#### Scenario: Handling directions with zero eligible instruments

- **WHEN** no instrument in `workingDraft.instruments` satisfies the capability flag required by the selected direction
- **THEN** the target field displays a clear localized notice explaining which capability is needed, and submission is blocked with an inline error

### Requirement: Cash Flow Schedule, Amount, and Calendar Validation

The Cash Flow Rule form SHALL use calendar date picking producing timezone-free ISO calendar dates (`YYYY-MM-DD`), enforce all simulation-engine numeric (`amount > 0` finite) and schedule invariants (`endDate >= startDate`, integer `dayOfMonth` in `1..31` for `monthly`/`quarterly`/`annual` only), and display inline localized errors without mutating `workingDraft` on failure.

#### Scenario: Rejecting non-positive or malformed amounts

- **WHEN** the user enters `0`, a negative number, scientific notation, or non-numeric text in the amount field and submits
- **THEN** submission is blocked, an inline localized validation error explains that the amount must be greater than zero, and `workingDraft` is not mutated

#### Scenario: Rejecting invalid end date or out-of-range day of month

- **WHEN** the user sets a recurring rule's `endDate` earlier than `startDate`, or enters a `dayOfMonth` outside `1..31` (or non-integer) on a `monthly`, `quarterly`, or `annual` rule and submits
- **THEN** submission is blocked with inline localized validation errors on the affected fields and `workingDraft` is not mutated

#### Scenario: Omitting dayOfMonth for non-month cadences and one-off schedules

- **WHEN** the user enters a `dayOfMonth` on a `monthly` rule and then switches cadence to `weekly` or `biweekly`, or switches schedule kind to `one_off`
- **THEN** the `dayOfMonth` input is hidden and omitted from the submitted rule (and `one_off` submissions omit `startDate`, `endDate`, and `dayOfMonth`) so engine structural invariants are always satisfied, while `dayOfMonth` values `29..31` on month-based cadences follow engine month-end clamping

### Requirement: Delete Cash Flow Rule with Confirmation

The Edit Cash Flow Rule flow SHALL allow removing an existing rule from `workingDraft` after explicit confirmation while leaving `savedBaseline` untouched, including when the rule's target instrument is missing or incompatible.

#### Scenario: Confirming deletion of a cash-flow rule

- **WHEN** the user activates `Delete` in the Edit Cash Flow Rule sheet and confirms deletion
- **THEN** the rule is removed from `workingDraft.cashFlowRules`, `savedBaseline` remains unchanged, and the sheet closes

#### Scenario: Deleting a rule with a missing or incompatible target

- **WHEN** the user opens `Edit` on a cash-flow rule whose target instrument was deleted or lost its required capability, activates `Delete`, and confirms deletion without first fixing form validation errors
- **THEN** deletion bypasses form submission validation, removes the rule from `workingDraft.cashFlowRules`, leaves `savedBaseline` unchanged, and closes the sheet

#### Scenario: Canceling deletion of a cash-flow rule

- **WHEN** the user activates `Delete` in the Edit Cash Flow Rule sheet and cancels the confirmation dialog
- **THEN** the confirmation closes, the Edit sheet remains open with current draft inputs intact, and `workingDraft` is not mutated

### Requirement: Transient Action Feedback

The Portfolio screen SHALL emit localized transient success notifications when a cash-flow rule is created, updated, or deleted on `workingDraft`, SHALL emit an error notification only on an unexpected store failure, and SHALL keep validation errors inline without emitting success notifications.

#### Scenario: Showing success notification after committing a cash-flow mutation

- **WHEN** the user successfully creates, updates, or deletes a cash-flow rule on `workingDraft`
- **THEN** a localized success notification confirms the mutation while the modal closes

#### Scenario: Keeping validation failures inline without emitting success notifications

- **WHEN** Cash Flow Rule form submission fails inline validation
- **THEN** validation errors render inline in the sheet, `workingDraft` is not mutated, and no success notification is emitted

### Requirement: Localization and Multi-Currency Display

All Cash Flow Rules headings, schedule summaries, direction labels, form fields, date pickers, validation errors, and notifications SHALL render in the active application locale (`en` or `ru`) with locale-aware currency and calendar date formatting.

#### Scenario: Rendering Cash Flow Rules UI in Russian locale

- **WHEN** the application locale is switched to `ru`
- **THEN** all Cash Flow Rules headings, cadence and schedule labels, form controls, date formats, validation errors, and notifications render in Russian without clipping signed numeric amounts

### Requirement: Identifiable Cash Flow Target

The cash-flow editor SHALL identify the selected instrument by its display name, currency and annual rate. The amount SHALL indicate the selected instrument's currency.

#### Scenario: Distinguishing accounts with the same name

- **WHEN** a user selects the eligible Bank E account in RUB at 12.2% among accounts with the same name
- **THEN** the selected account still shows Bank E, RUB and its localized annual rate after the picker closes, and the amount is labeled in RUB

### Requirement: Cash Flow Rule Draft Status Indicators

Each cash-flow rule row in the Portfolio Cash Flow Rules section SHALL read its precomputed draft status from `cashFlowDraftStatusById` (`useCashFlowDraftStatus`) and display a localized `New` or `Edited` badge when its status is `"new"` or `"edited"`, applying a draft-state row highlight when no missing or incompatible target warning is active so target warnings remain visually dominant.

#### Scenario: Highlighting newly added and edited cash-flow rules

- **WHEN** `workingDraft` contains a newly added cash-flow rule, an edited baseline cash-flow rule, and an unchanged baseline cash-flow rule with valid target instruments
- **THEN** the new rule row displays the `New` badge and draft highlight, the edited rule row displays the `Edited` badge and draft highlight, and the unchanged rule row displays neither

#### Scenario: Preserving target warning prominence on a modified cash-flow rule

- **WHEN** an added or edited cash-flow rule targets a missing or capability-incompatible instrument
- **THEN** the row still displays its `New` or `Edited` badge while keeping the target-issue warning visually dominant without applying the competing draft-highlight container override
