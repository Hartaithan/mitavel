## MODIFIED Requirements

### Requirement: Instrument Draft Status Indicators

Each instrument card in the Portfolio ledger SHALL receive its precomputed draft status alongside its SQLite instrument row and display a localized `New` or `Edited` badge with a distinct draft-state card highlight when its status is `"new"` or `"edited"`, omitting both when `"unchanged"`.

#### Scenario: Highlighting newly added and modified instruments in the Portfolio ledger

- **WHEN** SQLite publishes a portfolio containing a newly added instrument, a baseline instrument modified via edit or balance override, and an unchanged baseline instrument
- **THEN** the new card displays the `New` badge and draft highlight, the modified card displays the `Edited` badge and draft highlight, and the unchanged card displays neither

#### Scenario: Clearing instrument draft indicators after saving or reverting baseline

- **WHEN** the user saves the baseline or confirms revert while viewing the Portfolio ledger
- **THEN** upon publication of the updated version, all `New` and `Edited` badges and draft highlights clear while active search and filter criteria remain preserved
- **AND** before refreshed metrics are ready, stale cards disable actions so removed instruments cannot be targeted
