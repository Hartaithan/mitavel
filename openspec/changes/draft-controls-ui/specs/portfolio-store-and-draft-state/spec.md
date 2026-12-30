# Spec Delta

## ADDED Requirements

### Requirement: Precomputed Write-Time Per-Cash-Flow Draft Status

`usePortfolioStore` SHALL compute and store `cashFlowDraftStatusById` (`"unchanged" | "new" | "edited"`) synchronously on every state mutation alongside `isDirty` and `draftStatusById`, and SHALL expose an `O(1)` `useCashFlowDraftStatus(ruleId)` selector hook returning `"unchanged"` for unknown IDs.

#### Scenario: Tracking new, edited, and unchanged cash-flow rules on write

- **WHEN** the user adds a new cash-flow rule, modifies an existing baseline cash-flow rule, and leaves another baseline cash-flow rule unchanged in `workingDraft`
- **THEN** `cashFlowDraftStatusById` maps the added rule ID to `"new"`, the modified rule ID to `"edited"`, and the unmodified rule ID to `"unchanged"` synchronously without deep comparison inside React selectors

#### Scenario: Clearing cash-flow draft status on save, revert, or editing back to baseline

- **WHEN** a modified cash-flow rule is edited back to its exact `savedBaseline` values, or `saveDraftAsBaseline` or `revertDraftToBaseline` is invoked
- **THEN** `cashFlowDraftStatusById` updates synchronously so every remaining rule reports `"unchanged"` and `useCashFlowDraftStatus` reflects `"unchanged"` in `O(1)` time

#### Scenario: Preserving cash-flow draft status across restart

- **WHEN** `workingDraft` contains added or edited cash-flow rules and a new store instance hydrates from persisted storage
- **THEN** `cashFlowDraftStatusById` restores `"new"` and `"edited"` entries immediately on hydration
