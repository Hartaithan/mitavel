# Spec Delta

## MODIFIED Requirements

### Requirement: Localization and Empty Portfolio Fallback

All Portfolio labels, badges, summaries, date pickers, and validation errors SHALL render in the active application locale (`en` or `ru`) with locale-aware currency, rate, and calendar date formatting, and an empty portfolio SHALL display a usable fallback with `Add first instrument` and `Import JSON backup` actions.

#### Scenario: Rendering Portfolio UI in Russian locale

- **WHEN** the application locale is switched to `ru`
- **THEN** all Portfolio headings, filter pills, instrument metadata, form labels, date formats, and validation messages render in Russian without clipping numeric columns

#### Scenario: Rendering an empty portfolio before onboarding polish

- **WHEN** `workingDraft.instruments` is empty
- **THEN** the Portfolio screen displays zeroed summary metrics and a clear empty fallback prompt with an `Add first instrument` button that opens the Add Instrument form and an `Import JSON backup` button that triggers the shared backup-import entry point feedback
