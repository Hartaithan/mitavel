## MODIFIED Requirements

### Requirement: Global Working Draft Bar Visibility Across Primary Screens

The application SHALL display a working-draft bar directly below the screen title header on all four primary destinations (`Overview`, `Portfolio`, `Maturities`, `Settings`) whenever the published SQLite draft differs from `savedBaseline` (including after app restart or reload), and SHALL omit the bar when published versions match or on standalone recovery routes (`+not-found`).

#### Scenario: Showing the draft bar after an unsaved edit and across navigation

- **WHEN** the user modifies an instrument or cash-flow rule and navigates across `Overview`, `Portfolio`, `Maturities`, and `Settings`
- **THEN** each primary destination displays the working-draft bar reflecting unsaved changes and live projection status from published SQLite data, while `+not-found` omits it

#### Scenario: Persisting draft bar visibility across restart

- **WHEN** the application restores unsaved draft changes after restart or reload
- **THEN** the working-draft bar appears with the first confirmed SQLite draft publication without requiring an additional edit or waiting for projection completion
- **AND** before publication completes or when SQLite is unavailable, missing data is never treated as a clean draft

#### Scenario: Hiding the draft bar when changes return to baseline

- **WHEN** the user edits a value back to baseline, saves the baseline, or confirms revert
- **THEN** once SQLite publishes matching draft and baseline state, the working-draft bar disappears across all primary screens

### Requirement: Saving Working Draft as Baseline

Activating `Save baseline` SHALL synchronously commit `workingDraft` to `savedBaseline` (flushing pending persistence), reset write-layer draft statuses, reflect the cleared state through SQLite without re-running the simulation, and emit a localized notification for the outcome.

#### Scenario: Committing unsaved draft changes as the new baseline

- **WHEN** the user saves an unsaved working draft and device storage write succeeds
- **THEN** `savedBaseline` matches `workingDraft`, a localized success notification is emitted, and once published in SQLite the working-draft bar and all `New` / `Edited` indicators clear without re-running the simulation

#### Scenario: Reporting storage unavailability when committing baseline

- **WHEN** device storage write fails while committing the baseline
- **THEN** the write-layer baseline updates in memory, the working-draft bar closes once SQLite publishes the clean state, and a localized warning reports that changes were applied in memory only instead of emitting a success toast
- **AND** a SQLite publication error is reported separately without re-invoking the baseline save command
- **AND** while portfolio persistence remains unavailable, a persistent localized shell warning about restart data-loss risk stays visible across primary screens even after the toast dismisses
- **AND** successful derived read-store cache writes do not clear the persistence warning

#### Scenario: Restarting after a memory-only baseline save

- **WHEN** the application restarts after a failed baseline disk write while an older persisted portfolio state exists in write storage
- **THEN** both `savedBaseline` and `workingDraft` hydrate from persisted write storage even if local SQLite holds newer draft statuses for the same `simHash`
- **AND** SQLite reconciles its draft statuses with the hydrated write state before displaying the working-draft bar or item badges
