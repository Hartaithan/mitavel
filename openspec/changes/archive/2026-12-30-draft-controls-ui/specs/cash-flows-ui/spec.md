# Spec Delta

## ADDED Requirements

### Requirement: Cash Flow Rule Draft Status Indicators

Each cash-flow rule row in the Portfolio Cash Flow Rules section SHALL read its precomputed draft status from `cashFlowDraftStatusById` (`useCashFlowDraftStatus`) and display a localized `New` or `Edited` badge when its status is `"new"` or `"edited"`, applying a draft-state row highlight when no missing or incompatible target warning is active so target warnings remain visually dominant.

#### Scenario: Highlighting newly added and edited cash-flow rules

- **WHEN** `workingDraft` contains a newly added cash-flow rule, an edited baseline cash-flow rule, and an unchanged baseline cash-flow rule with valid target instruments
- **THEN** the new rule row displays the `New` badge and draft highlight, the edited rule row displays the `Edited` badge and draft highlight, and the unchanged rule row displays neither

#### Scenario: Preserving target warning prominence on a modified cash-flow rule

- **WHEN** an added or edited cash-flow rule targets a missing or capability-incompatible instrument
- **THEN** the row still displays its `New` or `Edited` badge while keeping the target-issue warning visually dominant without applying the competing draft-highlight container override
