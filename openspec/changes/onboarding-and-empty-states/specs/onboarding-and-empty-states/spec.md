# Spec Delta

## Purpose

Provides the first-run Overview onboarding experience and dedicated Maturities empty state so users with an empty portfolio or without upcoming fixed-term deposits immediately understand core simulator capabilities and can create their first instrument or term deposit directly from the active screen.

## ADDED Requirements

### Requirement: First-Run Overview Onboarding Empty State

When `workingDraft.instruments` is empty, the Overview screen SHALL display an empty-state subtitle, a primary `Add first instrument` action, a secondary `Import JSON backup` action, and three product-capability highlights (tax and real inflation comparison, maturity drop-off alerts, and monthly expense coverage) without rendering developer test controls.

#### Scenario: Rendering Overview onboarding on a fresh empty portfolio

- **WHEN** the user opens Overview while `workingDraft.instruments` is empty
- **THEN** Overview displays the localized empty-state subtitle, the onboarding prompt with `Add first instrument` and `Import JSON backup` actions, and the three capability highlights, with no developer popover or standalone date-picker controls

#### Scenario: Leaving Overview onboarding once an instrument exists

- **WHEN** `workingDraft.instruments` contains at least one instrument (created on Overview, created on another screen, or restored via Revert)
- **THEN** Overview stops rendering the onboarding empty state and displays the non-empty Overview screen content

### Requirement: Direct Instrument Creation from Overview Onboarding

Activating `Add first instrument` in the Overview onboarding empty state SHALL open the Add Instrument sheet directly on Overview without navigating away; submitting a valid instrument SHALL add it to `workingDraft`, emit the localized creation toast, close the sheet, and transition Overview out of the onboarding empty state.

#### Scenario: Creating the first instrument directly on Overview

- **WHEN** the user activates `Add first instrument` on an empty Overview screen, completes valid instrument fields, and submits
- **THEN** the instrument is added to `workingDraft` while `savedBaseline` remains unchanged, the sheet closes, and Overview transitions out of the onboarding empty state with the working-draft bar visible

#### Scenario: Dismissing the Add Instrument sheet without saving on Overview

- **WHEN** the user opens the Add Instrument sheet from Overview onboarding and cancels or dismisses it without submitting
- **THEN** `workingDraft.instruments` remains empty and the Overview onboarding empty state remains visible

### Requirement: Dedicated Maturities Empty State

When `workingDraft.instruments` contains no fixed-term deposit whose timezone-free ISO calendar date (`YYYY-MM-DD`) satisfies `maturityDate >= calculationAnchorDate`, the Maturities screen SHALL display an empty-state subtitle and a dedicated empty state explaining that no upcoming fixed-term deposit maturities exist, with a primary `Add term deposit` action.

#### Scenario: Showing Maturities empty state for an empty portfolio

- **WHEN** the user opens Maturities while `workingDraft.instruments` is empty
- **THEN** Maturities displays the localized empty-state subtitle and the dedicated empty state with `Add term deposit`

#### Scenario: Showing Maturities empty state when only savings accounts or already-matured deposits exist

- **WHEN** `workingDraft.instruments` contains only open-ended savings accounts (such as `Bank E Savings Account`) or term deposits with `maturityDate < calculationAnchorDate`
- **THEN** Maturities displays the dedicated empty state with `Add term deposit`

#### Scenario: Showing non-empty Maturities content when an upcoming fixed-term deposit exists

- **WHEN** `workingDraft.instruments` contains an active or planned term deposit whose `maturityDate >= calculationAnchorDate` (including the exact boundary `maturityDate === calculationAnchorDate`, such as `Bank A Deposit` or `Bank C Rollover Deposit`)
- **THEN** Maturities omits the empty state and displays the non-empty Maturities screen content

#### Scenario: Updating Maturities empty state when calculationAnchorDate changes or draft reverts

- **WHEN** `calculationAnchorDate` in `workingDraft` moves past the `maturityDate` of every term deposit (so all deposits satisfy `maturityDate < calculationAnchorDate`), or when reverting `workingDraft` restores a baseline with upcoming deposits
- **THEN** Maturities transitions immediately to the empty state when no upcoming term deposits remain, and back to non-empty content when upcoming term deposits exist again

### Requirement: Direct Term Deposit Creation from Maturities Empty State

Activating `Add term deposit` in the Maturities empty state SHALL open the Add Instrument sheet directly on Maturities with `Term Deposit` selected by default without navigating away; submitting a valid term deposit with `maturityDate >= calculationAnchorDate` SHALL add it to `workingDraft`, close the sheet, and transition Maturities out of the empty state.

#### Scenario: Creating a term deposit directly from Maturities empty state

- **WHEN** the user activates `Add term deposit` on an empty Maturities screen, enters valid term-deposit fields with `maturityDate >= calculationAnchorDate`, and submits
- **THEN** the Add Instrument sheet opens with `Term Deposit` selected by default, submits the new term deposit to `workingDraft`, closes the sheet, and transitions Maturities out of the empty state

#### Scenario: Creating a savings account from the Maturities Add Instrument sheet

- **WHEN** the user opens `Add term deposit` on an empty Maturities screen, switches the instrument kind to `Savings`, enters valid fields, and submits
- **THEN** the savings account is added to `workingDraft`, the sheet closes cleanly without error, and Maturities continues displaying the dedicated no-upcoming-maturities empty state

### Requirement: Temporary Backup Import Entry Point Feedback

Activating `Import JSON backup` SHALL emit a localized informational toast indicating that JSON backup import is not yet available and will arrive with backup settings, without mutating `workingDraft` or navigating away.

#### Scenario: Activating Import JSON backup before backup settings are implemented

- **WHEN** the user activates `Import JSON backup` on Overview or Portfolio
- **THEN** a localized informational toast notifies the user that JSON backup import is coming soon, the user remains on the current screen, and `workingDraft` is unchanged

### Requirement: Localization, Draft Continuity, and Accessibility of Empty States

All Overview onboarding copy, highlights, Maturities empty-state copy, header subtitles, action labels, and backup-import notices SHALL resolve through the active locale (`en` default, `ru` supported), expose accessible button controls and heading semantics that accommodate longer Russian copy without clipping or overlapping across compact and desktop viewports, and preserve global working-draft bar visibility whenever `workingDraft` differs from `savedBaseline`.

#### Scenario: Rendering Overview and Maturities empty states in Russian

- **WHEN** the active locale is `ru` and the portfolio is empty on compact or desktop viewports
- **THEN** the Overview onboarding state, capability highlights, Maturities empty state, and temporary backup-import toast render in Russian with accessible button controls and without overlapping or clipping text

#### Scenario: Preserving working-draft bar when all instruments are removed in a draft

- **WHEN** the user deletes the last instrument from a saved baseline portfolio in `workingDraft` and visits Overview, Portfolio, or Maturities
- **THEN** the screen displays its empty state while keeping the global working-draft bar visible so the user can still save or revert the baseline
