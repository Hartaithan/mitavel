## MODIFIED Requirements

### Requirement: Cash Flow Rule Draft Status Indicators

Each cash-flow rule row in the Portfolio Cash Flow Rules section SHALL receive its precomputed draft status from the same SQLite snapshot as the rule data and target warning, displaying a localized `New` or `Edited` badge when its status is `"new"` or `"edited"`, and applying a draft-state row highlight only when no missing or incompatible target warning is active so target warnings remain visually dominant.

#### Scenario: Highlighting newly added and edited cash-flow rules

- **WHEN** newly added, edited baseline, and unchanged baseline cash-flow rules with valid target instruments are published in SQLite
- **THEN** the new rule row displays the `New` badge and draft highlight, the edited rule row displays the `Edited` badge and draft highlight, and the unchanged rule row displays neither

#### Scenario: Preserving target warning prominence on a modified cash-flow rule

- **WHEN** an added or edited cash-flow rule targets a missing or capability-incompatible instrument
- **THEN** the row still displays its `New` or `Edited` badge while keeping the target-issue warning visually dominant without applying the competing draft-highlight container override
