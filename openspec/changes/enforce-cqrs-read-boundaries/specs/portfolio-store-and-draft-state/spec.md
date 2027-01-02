## MODIFIED Requirements

### Requirement: Granular Portfolio and Settings Persistence Hooks

The application SHALL expose write commands, SQLite-backed draft and dirty-status reads, persistence recovery and `storageUnavailable` flags for portfolio and settings stores, and recovery-status clearing separately, without exposing full `workingDraft`, `savedBaseline`, or write-layer collections to React screens or forms. Persisted draft and currency settings SHALL remain complete inputs to deterministic projections.

#### Scenario: Running live projection from persisted portfolio and settings stores

- **WHEN** the anonymized canonical portfolio, display currency `"RUB"`, and `1 USD = 90 RUB` are loaded and `workingDraft` is passed to `runPortfolioProjection`
- **THEN** the projection completes cleanly and reproduces the canonical reference output both before and after storage rehydration

#### Scenario: Saving and reverting baseline state

- **WHEN** the user saves the baseline or reverts draft changes
- **THEN** the global dirty flag and per-instrument and per-rule draft statuses publish together in SQLite without waiting for projection recalculation
- **AND** saving without changing simulation inputs does not trigger simulation or clear active search or filters
- **AND** reverting to a different version refreshes dependent views and blocks actions against removed entities

### Requirement: Precomputed Write-Time Dirty Flag and Per-Instrument Draft Status

The write layer SHALL atomically compute `isDirty` and `draftStatusById` (`"unchanged" | "new" | "edited"`) on every instrument, cash-flow, balance-override, anchor-date, horizon, save, revert, replace, and reset mutation. UI components SHALL read precomputed dirty state and instrument statuses from SQLite without deep structural comparison.

#### Scenario: Dirty flag and draft status update on save or revert

- **WHEN** the user modifies an instrument and saves the working draft as the new baseline
- **THEN** in the same state transition `isDirty` becomes `false` and every instrument status becomes `"unchanged"` without triggering a simulation rerun
- **AND** once published in SQLite, the precomputed status reads in `O(1)` time

### Requirement: Precomputed Write-Time Per-Cash-Flow Draft Status

The write layer SHALL atomically update `cashFlowDraftStatusById` alongside `isDirty` and `draftStatusById` on every mutation. Published SQLite rule rows SHALL expose each rule's precomputed status in `O(1)` time, defaulting unknown IDs to `"unchanged"`.

#### Scenario: Tracking new, edited, and unchanged cash-flow rules on write

- **WHEN** a cash-flow rule is added, a baseline rule is edited, and a third remains unchanged
- **THEN** write-time state records `"new"`, `"edited"`, and `"unchanged"` respectively without comparison in React

#### Scenario: Clearing cash-flow draft status on save, revert, or editing back to baseline

- **WHEN** an edited rule returns to baseline values manually, or the user saves or reverts the baseline
- **THEN** write-time status resets to `"unchanged"`, readable in `O(1)` time from the published SQLite row

#### Scenario: Preserving cash-flow draft status across restart

- **WHEN** a persisted working draft containing added and edited cash-flow rules hydrates on restart
- **THEN** `"new"` and `"edited"` statuses are computed on hydration and appear in the first published SQLite result

## ADDED Requirements

### Requirement: SQLite-Backed Editor Sessions and Empty-State Queries

The application SHALL read action availability, empty states, editor initial seeds, selectable target options, and delete-reference warnings from the latest published SQLite draft independently of forecast readiness, and write commands SHALL revalidate `expectedRevision` and domain invariants at execution time.

#### Scenario: Single session query when opening an editor

- **WHEN** the user opens create or edit for an instrument or cash-flow rule
- **THEN** one session query loads initial seed values, current draft revision, and startup option lists from a consistent SQLite snapshot
- **AND** individual form fields execute zero mount-time queries and render no per-field initial loading states
- **AND** editing a name or numeric amount triggers zero option reads, delete-reference queries, or simulations

#### Scenario: Modal editor hosted in a portal above the screen

- **WHEN** an editor or balance-override sheet renders in a portal layer on iOS, Android, or Web
- **THEN** its domain queries follow the owning screen's focus lifecycle regardless of portal placement
- **AND** opening option pickers or re-rendering fields creates no additional domain query subscriptions
- **WHEN** SQLite becomes unavailable and later recovers while the modal stays open
- **THEN** the modal preserves local inputs and its initial `baseRevision`, allows dismissal, and rechecks snapshot freshness before re-enabling submit

#### Scenario: Switching cash-flow rule direction

- **WHEN** the user toggles a cash-flow rule between contribution and withdrawal
- **THEN** the form selects the matching preloaded option list in `O(1)` without re-querying SQLite or scanning collections
- **AND** a compatible selected target is preserved, an incompatible target clears with feedback, and the selected target's currency resolves by ID

#### Scenario: Changing instrument currency or maturity date

- **WHEN** the user changes an instrument's currency or a date affecting target eligibility
- **THEN** the form refreshes only dependent option lists while preserving entered fields and unaffected lists
- **AND** while the refresh is pending, dependent pickers and submit are disabled and stale responses never overwrite newer options
- **AND** delete references and balance-override simulations are queried only when triggered by the corresponding user action

#### Scenario: Pending or failed editor read

- **WHEN** initial seed data, current revision, or required options are pending or fail to load from SQLite
- **THEN** the form distinguishes loading from error, blocks dependent actions, preserves local input, and allows closing or retrying the failed read
- **AND** a response belonging to another session, entity, revision, or parameter set never populates the form or enables submission

#### Scenario: Write accepted but SQLite publication fails

- **WHEN** the write layer accepts a command while SQLite fails to publish the updated draft
- **THEN** the application reports a read-sync failure, blocks duplicate submission, and retries publication from the accepted write state without repeating the write command

#### Scenario: Empty states before forecast readiness

- **WHEN** SQLite has published the current draft while projection calculation is still running or has failed
- **THEN** empty-portfolio checks reflect actual draft contents and upcoming-maturity checks inspect `maturityDate >= calculationAnchorDate` without capping at the chart horizon
- **AND** creating a first instrument works on an empty portfolio and existing draft data stays intact when projection fails

#### Scenario: Concurrent draft edit while an editor is open

- **WHEN** a newer draft revision publishes after a form initialized and the editor receives refreshed data for the same entity
- **THEN** the form preserves user input and its initial `baseRevision`, updates available options, and surfaces a revision conflict until reconciled
- **AND** submitting a stale `expectedRevision` is blocked and rejected even if another write lands between tap and execution
- **AND** reopening a form never seeds inputs from a stale cached query result

#### Scenario: Target becomes invalid while an editor is open

- **WHEN** a selected target instrument is deleted, loses required capability, or would form a routing cycle
- **THEN** the editor refreshes available options without losing entered inputs and prevents saving the invalid link
- **AND** a rejected command leaves the portfolio unchanged, never creates a duplicate for a deleted entity, and emits no success toast

#### Scenario: Verifying delete references before removing an instrument

- **WHEN** the user requests deletion of an instrument referenced by other instruments or cash-flow rules
- **THEN** the confirmation dialog displays current interest-routing, maturity-action, and cash-flow references prior to confirmation
- **AND** if references change before confirmation completes, the delete command rejects the stale `expectedRevision` instead of deleting under an outdated warning

### Requirement: Parameter-Scoped Balance Override Preview

The balance-override simulated balance preview SHALL depend solely on `(simHash, instrumentId, targetDate)` for a valid date within anchor bounds; typing the actual balance SHALL recompute only the numeric delta without re-running simulation or mutating the portfolio.

#### Scenario: Typing actual balance and changing override date

- **WHEN** the user enters successive digits for actual balance while `simHash`, `instrumentId`, and `targetDate` remain unchanged
- **THEN** zero additional simulations or dependency graph traversals execute and the displayed delta matches the current input
- **AND** changing `targetDate` or `simHash` never displays the prior query's delta for the new parameters

#### Scenario: Baseline saved without changing simulation inputs

- **WHEN** the balance-override sheet is open and a baseline save completes with the same `simHash`
- **THEN** the existing numeric balance preview is reused without re-running simulation
- **AND** submission is blocked on the revision conflict and a command with the original `expectedRevision` is rejected without losing user input

#### Scenario: Partial or unavailable simulation preview

- **WHEN** `targetDate` precedes the current balance anchor date or upstream sources have newer anchor dates
- **THEN** the preview preserves the distinction between unavailable and approximate results and lists excluded source names without duplicates
- **AND** an out-of-bounds date or missing instrument does not invoke simulation
