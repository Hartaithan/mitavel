# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Identifiable Cash Flow Target

The cash-flow editor SHALL identify the selected instrument by its display name, currency and annual rate. The amount SHALL indicate the selected instrument's currency.

#### Scenario: Distinguishing accounts with the same name

- **WHEN** a user selects the eligible Bank E account in RUB at 12.2% among accounts with the same name
- **THEN** the selected account still shows Bank E, RUB and its localized annual rate after the picker closes, and the amount is labeled in RUB
