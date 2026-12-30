# Spec Delta

## ADDED Requirements

### Requirement: Instrument Draft Status Indicators

Each instrument card in the Portfolio ledger SHALL read its precomputed draft status from `draftStatusById` (`useInstrumentDraftStatus`) and display a localized `New` or `Edited` badge alongside a distinct draft-state card highlight when its status is `"new"` or `"edited"`, omitting both when `"unchanged"`.

#### Scenario: Highlighting newly added and modified instruments in the Portfolio ledger

- **WHEN** `workingDraft` contains a newly added instrument, a modified baseline instrument (such as after an edit or force balance override), and an unchanged baseline instrument
- **THEN** the new instrument card displays the `New` badge and draft highlight, the modified instrument card displays the `Edited` badge and draft highlight, and the unchanged instrument card displays neither

#### Scenario: Clearing instrument draft indicators after saving or reverting baseline

- **WHEN** the user commits `Save baseline` or confirms `Revert` in the working-draft bar while viewing the Portfolio ledger
- **THEN** all instrument `New` and `Edited` badges and draft highlights clear immediately while preserving active filter and search criteria
