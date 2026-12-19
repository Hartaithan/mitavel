# Portfolio Store and Draft State Delta Specification

## ADDED Requirements

### Requirement: Precomputed Write-Time Dirty Flag and Per-Instrument Draft Status

`usePortfolioStore` SHALL compute and store `isDirty` and `draftStatusById` (`"unchanged" | "new" | "edited"`) synchronously on every state mutation (`addInstrument`, `updateInstrument`, `removeInstrument`, `overrideInstrumentBalance`, cash-flow mutations, `setCalculationAnchorDate`, `setHorizonMonths`, `saveDraftAsBaseline`, `revertDraftToBaseline`, `replacePortfolio`, `resetPortfolio`) instead of running deep structural equality inside React selectors.

#### Scenario: Dirty flag and draft status update on save or revert

- **WHEN** the user edits an instrument and then invokes `saveDraftAsBaseline`
- **THEN** `isDirty` becomes `false` and every instrument's `draftStatusById` entry becomes `"unchanged"` without requiring a read-model simulation rerun
- **AND** `useIsPortfolioDirty` reads the stored boolean in `O(1)` time.

---

### Requirement: Deterministic Simulation Hash Excluding Horizon

`src/store/utils/snapshot-hash.ts` SHALL compute a deterministic `simHash` over `(instruments, cashFlowRules, calculationAnchorDate)` explicitly excluding `horizonMonths`.

#### Scenario: Changing horizonMonths preserves simHash

- **WHEN** `setHorizonMonths` updates `workingDraft.horizonMonths` from `18` to `36`
- **THEN** `computeSimulationHash(workingDraft)` returns the exact same hash string
- **AND** `ProjectionCoordinator` does not trigger a simulation rerun.

---

### Requirement: Working Draft Persistence with Debounce and Lifecycle Flush

Draft edits to `workingDraft` SHALL debounce synchronous disk serialization (`JSON.stringify` + `setItem`) while guaranteeing immediate `flush()` on explicit lifecycle transitions so no user edits are lost.

#### Scenario: Explicit commit and app background flush

- **WHEN** a draft edit is pending in the persistence debounce timer and the user invokes `saveDraftAsBaseline`, `revertDraftToBaseline`, `replacePortfolio`, or `resetPortfolio`, OR the app enters background (`AppState` on native, `visibilitychange` to `"hidden"` or `pagehide` on web)
- **THEN** pending `workingDraft` state is flushed immediately to `syncStorage` before returning or suspending.
