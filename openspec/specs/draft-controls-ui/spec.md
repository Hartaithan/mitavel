# draft-controls-ui Specification

## Purpose

Provides the global working-draft control bar across primary screens and shared item-level draft indicators so users can see persisted unsaved changes, commit the working draft as the new saved baseline, or confirm discarding edits back to the last saved baseline.

## Requirements

### Requirement: Global Working Draft Bar Visibility Across Primary Screens

The application SHALL display a working-draft bar directly below the screen title header on all four primary destinations (`Overview`, `Portfolio`, `Maturities`, `Settings`) whenever `workingDraft` differs from `savedBaseline` (including after app restart or browser reload), and SHALL omit the bar when `workingDraft` matches `savedBaseline` or on standalone recovery routes (`+not-found`).

#### Scenario: Showing the draft bar after an unsaved edit and across navigation

- **WHEN** the user modifies an instrument or cash-flow rule on `workingDraft` and navigates across `Portfolio`, `Overview`, `Maturities`, and `Settings`
- **THEN** each primary destination displays the working-draft bar indicating unsaved changes with active live projection, while standalone `+not-found` omits it

#### Scenario: Persisting draft bar visibility across restart

- **WHEN** the user leaves unsaved draft changes in `workingDraft` and reloads the application from persisted storage
- **THEN** the working-draft bar renders immediately on the active primary screen without requiring an additional edit

#### Scenario: Hiding the draft bar when changes return to baseline

- **WHEN** the user edits a field back to its `savedBaseline` value, commits the draft, or reverts to the baseline
- **THEN** the working-draft bar disappears across all primary screens

### Requirement: Saving Working Draft as Baseline

Activating `Save baseline` in the working-draft bar SHALL commit `workingDraft` to `savedBaseline` synchronously (flushing pending persistence), clear the dirty state and item-level draft indicators immediately without triggering a simulation rerun, and emit a localized success notification (or an error notification if device storage is unavailable).

#### Scenario: Committing unsaved draft changes as the new baseline

- **WHEN** the user activates `Save baseline` while unsaved draft changes exist and persistence succeeds
- **THEN** `savedBaseline` updates to match `workingDraft`, the working-draft bar disappears, all item-level `New` and `Edited` indicators clear without rerunning the simulation, and a localized success toast confirms the baseline was saved

#### Scenario: Reporting storage unavailability when committing baseline

- **WHEN** the user activates `Save baseline` and device storage write fails (`storageUnavailable` is `true`)
- **THEN** the in-memory baseline still updates and the working-draft bar closes, and a localized error toast warns that changes were applied in memory only instead of emitting a success toast

### Requirement: Confirmed Revert to Saved Baseline

Activating `Revert` in the working-draft bar SHALL open a localized confirmation dialog before discarding edits; confirming SHALL restore `workingDraft` from `savedBaseline`, clear draft indicators, reflect baseline projections (rerunning the simulation only when simulation inputs changed), and emit a localized success toast (or error toast when storage is unavailable), while canceling or dismissing SHALL preserve `workingDraft`.

#### Scenario: Confirming revert discards unsaved draft changes

- **WHEN** the user activates `Revert` in the working-draft bar, confirms the revert dialog, and persistence succeeds
- **THEN** `workingDraft` is restored to `savedBaseline`, the confirmation dialog and working-draft bar close, item-level draft indicators clear, projections reflect baseline values, and a localized success toast confirms the revert

#### Scenario: Canceling or dismissing revert preserves the working draft

- **WHEN** the user activates `Revert` in the working-draft bar and cancels or dismisses the confirmation dialog (via Cancel, backdrop, `Escape`, or Android hardware Back)
- **THEN** the confirmation dialog closes, `workingDraft` remains unchanged, the working-draft bar stays visible, and no revert notification is emitted

### Requirement: Shared Item-Level Draft Status Indicators

The application SHALL expose a reusable localized draft status indicator (`New` for items absent from `savedBaseline`, `Edited` for items whose fields differ from `savedBaseline`, omitted for `unchanged` items) readable by `Portfolio` and future `Maturities` / `Overview` lists without duplicating status mapping or label resolution.

#### Scenario: Rendering distinct New and Edited indicators

- **WHEN** an item has precomputed draft status `"new"` versus `"edited"` versus `"unchanged"`
- **THEN** the indicator renders the localized `New` badge for `"new"`, the localized `Edited` badge for `"edited"`, and renders nothing for `"unchanged"`

### Requirement: Localization, Responsiveness, and Accessibility of Draft Controls

All working-draft bar labels, action buttons, revert confirmation copy, toast messages, and item-level draft badges SHALL resolve through the active locale (`en` default, `ru` supported), remain legible without clipping or overlapping on compact and desktop viewports, and expose appropriate accessibility roles (`status` on the bar, button labels, and alert-dialog focus/dismissal semantics).

#### Scenario: Switching locale to Russian while draft controls are visible

- **WHEN** the active locale is `ru` and unsaved draft changes exist on compact or desktop viewports
- **THEN** the working-draft bar, `Save baseline` and `Revert` actions, revert confirmation dialog, toast feedback, and `New` / `Edited` badges render in Russian without clipping or hiding interactive controls
