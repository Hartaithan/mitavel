# portfolio-store-and-draft-state Specification

## Purpose

Provides local-first synchronous persistence for portfolio and application settings across iOS, Android, and Web, backed by versioned schema validation and migrations aligned with the pure simulation engine and persisted Working Draft vs Saved Baseline state.

## Requirements

### Requirement: Unified Synchronous Platform Storage Interface

The persistence layer SHALL expose a unified synchronous key-value storage contract (`getItem`, `setItem`, `removeItem`) implemented via `expo-sqlite/kv-store` sync operations on native platforms and `window.localStorage` on web, and SHALL degrade safely without throwing if storage access fails or is unavailable.

#### Scenario: Synchronous read, write, and removal across platforms

- **WHEN** a persisted store writes a serialized payload for a key, reads it back immediately, and later removes the key
- **THEN** `getItem` returns the exact stored string synchronously after `setItem` and returns `null` after `removeItem` without asynchronous loading states

#### Scenario: Handling unavailable or failing browser storage

- **WHEN** web `window.localStorage` is unavailable or throws a security or quota error during read, write, or remove
- **THEN** the adapter catches the error without crashing the application, falls back to in-memory storage so operations continue working, and reports storage unavailability to the store

### Requirement: Versioned Portfolio Schema Validation Aligned with Domain Types

The persistence schema SHALL validate `PortfolioSnapshot` payloads (`instruments`, `cashFlowRules`, `calculationAnchorDate`, `horizonMonths`) against all `validateProjectionInput` and `assertValidCashFlowRules` domain invariants (including date bounds relative to `calculationAnchorDate`), SHALL allow routing or maturity references handled by engine fallbacks, and SHALL keep the simulation engine free of schema, store, or storage imports.

#### Scenario: Validating a canonical multi-currency portfolio snapshot

- **WHEN** validating the anonymized canonical portfolio matching `docs/product.md` (term deposits, planned rollover deposit, savings account, USD deposit, empty `cashFlowRules`, `horizonMonths` 18)
- **THEN** validation succeeds and returns a normalized `PortfolioSnapshot` directly accepted by `runPortfolioProjection`

#### Scenario: Validating recurring and one-off cash-flow rules

- **WHEN** validating a portfolio snapshot containing recurring (`weekly`, `biweekly`, `monthly`, `quarterly`, `annual`) and one-off contribution/withdrawal rules with valid positive finite amounts and calendar dates
- **THEN** validation succeeds and returns a typed `PortfolioSnapshot` directly accepted by `runPortfolioProjection`

#### Scenario: Rejecting malformed dates, anchor-relative invariants, and duplicate IDs

- **WHEN** validating a payload with an impossible calendar date (such as `"2026-02-29"`), `horizonMonths` outside `1..120`, a negative balance or rate, `balanceAnchorDate > calculationAnchorDate`, a future-starting instrument with `balanceAnchorDate !== startDate`, a `balanceAnchorDate` more than 120 months before `calculationAnchorDate`, a term deposit with `maturityDate <= startDate`, a `min_monthly_balance` savings account with a non-`first_day_of_month` payout schedule, or duplicate instrument/rule IDs
- **THEN** validation fails with structured validation errors and does not accept the invalid snapshot

#### Scenario: Allowing routing and maturity target references handled by engine fallback

- **WHEN** validating a portfolio snapshot where an instrument's `interestRouting` or `maturityAction` references a missing, cyclic, or non-replenishable target instrument ID
- **THEN** schema validation succeeds because cross-instrument routing enforcement belongs to UI validation and simulation-engine runtime fallback

#### Scenario: Preserving simulation engine purity

- **WHEN** inspecting imports across `src/features/projection-engine/`
- **THEN** zero files import `zod`, `zustand`, `expo-sqlite`, React, or any module from `src/store/`

### Requirement: Sequential Schema Migration and Corrupted Payload Recovery

Every persisted store payload SHALL include an explicit integer `schemaVersion`, upgrade older versions sequentially (`v -> v + 1`) before validating against the current schema, and recover cleanly to default state without throwing if stored data is malformed JSON, schema-invalid, missing a migration step, or from an unsupported future version, preserving the raw payload in a backup key before recovery.

#### Scenario: Upgrading an older schema version sequentially

- **WHEN** a persisted payload with an older supported `schemaVersion` is loaded through the migration pipeline
- **THEN** registered migration steps execute in strict ascending version order until reaching the current `schemaVersion`, the raw pre-migration string is copied to `<key>.backup` if no backup exists yet, the validated migrated payload is written to the primary key immediately, `recoveryStatus` reports `migrated` with `fromVersion` and `toVersion` once (and `none` on subsequent startups), and if the write fails the migrated state stays in memory with `storageUnavailable` set to `true`

#### Scenario: Recovering from corrupted JSON, missing migration step, or unsupported future version

- **WHEN** persisted storage contains malformed JSON, a schema-invalid payload, a version gap with a missing migration step, or a `schemaVersion` higher than the current supported version
- **THEN** store hydration does not throw, copies the raw payload to the store's backup key if no backup exists yet, falls back to the safe default initial state without overwriting the primary key on read, and sets `recoveryStatus` to `recovered` with the specific reason and `backupCreated` flag

### Requirement: Persisted Working Draft vs Saved Baseline State

The portfolio store SHALL maintain and synchronously persist both `savedBaseline` and `workingDraft` across app restarts and reloads, SHALL derive `isDirty` deterministically from structural equality between `workingDraft` and `savedBaseline`, and SHALL support committing the draft (`saveDraftAsBaseline`) or discarding edits (`revertDraftToBaseline`).

#### Scenario: Persisting an unfinished working draft across restart

- **WHEN** a user edits an instrument's interest rate in `workingDraft` without saving, and a new store instance hydrates from the same storage
- **THEN** the rehydrated store restores both the modified `workingDraft` and the unchanged `savedBaseline`, and `isDirty` remains `true`

#### Scenario: Clearing dirty state when editing back to baseline values

- **WHEN** a user changes `horizonMonths` from `18` to `36` and then changes it back to `18`
- **THEN** `isDirty` becomes `true` after the first edit and returns to `false` after the second edit without requiring an explicit revert

#### Scenario: Preserving dirty state stability across JSON serialization and restart

- **WHEN** a snapshot contains explicit `undefined` optional fields (such as `name: undefined` or `maturityAction: undefined`) and is persisted and rehydrated across a restart
- **THEN** structural equality treats omitted and `undefined` optional properties as equal while preserving array element order significance, so `isDirty` remains identical before and after restart

#### Scenario: Saving working draft as baseline and reverting future edits

- **WHEN** `saveDraftAsBaseline` is called on a dirty draft, followed by another draft edit and then `revertDraftToBaseline`
- **THEN** `saveDraftAsBaseline` updates and persists `savedBaseline` to match `workingDraft` (`isDirty: false`), and `revertDraftToBaseline` restores `workingDraft` to that committed baseline (`isDirty: false`)

#### Scenario: Calling save or revert on an already clean draft

- **WHEN** `saveDraftAsBaseline` or `revertDraftToBaseline` is called while `isDirty` is `false`
- **THEN** the action is a no-op that neither writes to storage nor notifies store subscribers

### Requirement: Working Draft Instrument CRUD and Force Balance Override

The portfolio store SHALL provide actions to add, replace-update by `id`, remove (no-op if unknown `id`), and force-override the balance of instruments on `workingDraft` only, leaving `savedBaseline` untouched and rejecting any edit that violates `validateProjectionInput` or uses duplicate/unknown IDs without mutating state.

#### Scenario: Adding, replacing, and removing an instrument in working draft

- **WHEN** `addInstrument`, `updateInstrument` (full replacement by matching `id`, including valid `kind` changes), and `removeInstrument` are invoked on the portfolio store
- **THEN** each operation updates `workingDraft.instruments` immutably, persists the updated draft, and leaves `savedBaseline.instruments` unchanged, while `removeInstrument` with an unknown ID is a safe no-op

#### Scenario: Applying a force balance override

- **WHEN** `overrideInstrumentBalance` is called for an existing instrument with a finite non-negative `balance` and a `balanceAnchorDate` satisfying engine date invariants relative to `startDate` and `calculationAnchorDate`
- **THEN** only that instrument's `balance` and `balanceAnchorDate` update in `workingDraft`, `savedBaseline` remains unchanged, and `isDirty` becomes `true`

#### Scenario: Rejecting duplicate ID, unknown ID, or anchor-date invariant violations

- **WHEN** `addInstrument` receives an existing instrument ID, or `updateInstrument` / `overrideInstrumentBalance` receives an unknown ID, negative balance, or `balanceAnchorDate` after `calculationAnchorDate` or more than 120 months before it
- **THEN** the action throws a `RangeError` and leaves both `workingDraft` and `savedBaseline` unchanged

### Requirement: Working Draft Cash Flow Rules and Projection Parameters

The portfolio store SHALL provide actions to add, replace-update by `id`, and remove (no-op if unknown `id`) cash-flow rules and to update `calculationAnchorDate` and `horizonMonths` (`1..120`) on `workingDraft` only, rejecting any edit that violates schema, `validateProjectionInput`, or `assertValidCashFlowRules` invariants without mutating state.

#### Scenario: Managing cash-flow rules and horizon in working draft

- **WHEN** a recurring contribution rule is added, replaced via `updateCashFlowRule`, and removed via `removeCashFlowRule`, or `calculationAnchorDate` and `horizonMonths` are updated
- **THEN** `workingDraft` reflects each validated change immediately, persists to storage, and leaves `savedBaseline` unchanged, while `removeCashFlowRule` with an unknown ID is a safe no-op

#### Scenario: Rejecting duplicate or unknown rule IDs and invalid projection parameters

- **WHEN** `addCashFlowRule` receives a duplicate rule ID, `updateCashFlowRule` receives an unknown rule ID, `setHorizonMonths` receives `0`, `121`, or a non-integer, or `setCalculationAnchorDate` receives a malformed date or a date that invalidates an existing instrument's `balanceAnchorDate` / `startDate` invariants
- **THEN** the action throws a `RangeError` and preserves the prior `workingDraft`

### Requirement: Full Snapshot Replacement and Reset

The portfolio store SHALL support replacing the portfolio with a validated `PortfolioSnapshot` (updating `workingDraft` only or committing both `workingDraft` and `savedBaseline`), rejecting invalid snapshots without mutating state, and resetting the portfolio to an empty default state.

#### Scenario: Loading a snapshot as a committed baseline vs as a draft

- **WHEN** `replacePortfolio(snapshot, { commitAsBaseline: true })` is called versus `replacePortfolio(snapshot)`
- **THEN** committing updates both `workingDraft` and `savedBaseline` with `isDirty: false`, while omitting `commitAsBaseline` updates only `workingDraft` and marks `isDirty: true` when it differs from `savedBaseline`

#### Scenario: Rejecting an invalid snapshot in replacePortfolio

- **WHEN** `replacePortfolio` receives a snapshot failing schema, `validateProjectionInput`, or `assertValidCashFlowRules` checks
- **THEN** the action throws a `RangeError` and leaves both `workingDraft` and `savedBaseline` unchanged

#### Scenario: Resetting the portfolio to empty defaults

- **WHEN** `resetPortfolio` is called
- **THEN** both `workingDraft` and `savedBaseline` reset to an empty portfolio (`instruments: []`, `cashFlowRules: []`) with valid default `calculationAnchorDate` and `horizonMonths`, and `isDirty` is `false`

### Requirement: Persisted Application Settings Store

The application settings store SHALL persist `locale`, `displayCurrency`, and `fxRates` through the unified synchronous storage adapter and versioned schema migration pipeline, preserving defaults (`en`, `RUB`, `1 USD = 90 RUB`), selector isolation, forward-compatible merging of new registry currencies into stored `fxRates`, and recovery/storage status reporting.

#### Scenario: Persisting and rehydrating settings across restart

- **WHEN** `setLocale("ru")`, `setDisplayCurrency("USD")`, and `setFxRate("USD", "RUB", 95)` are called and a new settings store hydrates from the same storage
- **THEN** the rehydrated settings store restores `locale: "ru"`, `displayCurrency: "USD"`, and `1 USD = 95 RUB` synchronously without reverting to defaults

#### Scenario: Merging newly added registry currencies into stored FX rates

- **WHEN** persisted settings contain valid `fxRates` with matching `baseCurrency` and `rates[baseCurrency] === 1` from a prior app version that lacks a newly registered currency code or contains a removed currency key
- **THEN** hydration preserves the user's saved `locale`, `displayCurrency`, and valid currency rates while silently filling missing registered currencies from `DEFAULT_FX_RATES`, ignoring removed keys, keeping `recoveryStatus` as `none`, and creating no backup

#### Scenario: Falling back an invalid locale or display currency without resetting valid settings

- **WHEN** persisted settings have a valid envelope and valid `fxRates` but an unsupported `locale` or `displayCurrency` value
- **THEN** only the invalid field falls back to its default (`"en"` or `"RUB"`), all other valid settings fields are preserved, `recoveryStatus` remains `none`, and no backup is created

#### Scenario: Recovering invalid FX rates while preserving locale and display currency

- **WHEN** persisted settings have a valid envelope and valid `locale`/`displayCurrency`, but `fxRates` contains a non-positive/non-finite rate, a mismatched or removed `baseCurrency`, or `rates[baseCurrency] !== 1`
- **THEN** `locale` and `displayCurrency` are preserved, `fxRates` resets to `DEFAULT_FX_RATES`, the raw payload is copied to `mitavel.settings.backup` (if no backup exists yet), and `recoveryStatus` reports `recovered` with reason `fx_rates_invalid`

#### Scenario: Recovering settings store from unreadable envelope or corrupted JSON

- **WHEN** persisted settings storage contains malformed JSON, an unreadable envelope, a missing migration step, or an unsupported future `schemaVersion`
- **THEN** hydration copies the raw payload to `mitavel.settings.backup` (if no backup exists yet), recovers safely to `locale: "en"`, `displayCurrency: "RUB"`, and `1 USD = 90 RUB` without throwing, and sets `recoveryStatus` to `recovered`

### Requirement: Granular Portfolio and Settings Persistence Hooks

The application SHALL expose granular React selector hooks for portfolio draft state, baseline state, dirty status, actions, and both portfolio and settings persistence/recovery status (`recoveryStatus`, `storageUnavailable`, `clearRecoveryStatus`), and the stored `workingDraft` combined with persisted `displayCurrency` and `fxRates` SHALL pass directly into `runPortfolioProjection` to produce deterministic projections.

#### Scenario: Running live projection from persisted portfolio and settings stores

- **WHEN** the anonymized canonical portfolio is loaded into `usePortfolioStore` and `useSettingsStore` holds `displayCurrency: "RUB"` and `1 USD = 90 RUB`, and `workingDraft` is passed to `runPortfolioProjection`
- **THEN** the projection executes cleanly and matches the canonical reference scenario output both before and after storage rehydration

### Requirement: Precomputed Write-Time Dirty Flag and Per-Instrument Draft Status

`usePortfolioStore` SHALL compute and store `isDirty` and `draftStatusById` (`"unchanged" | "new" | "edited"`) synchronously on every state mutation (`addInstrument`, `updateInstrument`, `removeInstrument`, `overrideInstrumentBalance`, cash-flow mutations, `setCalculationAnchorDate`, `setHorizonMonths`, `saveDraftAsBaseline`, `revertDraftToBaseline`, `replacePortfolio`, `resetPortfolio`) instead of running deep structural equality inside React selectors.

#### Scenario: Dirty flag and draft status update on save or revert

- **WHEN** the user edits an instrument and then invokes `saveDraftAsBaseline`
- **THEN** `isDirty` becomes `false` and every instrument's `draftStatusById` entry becomes `"unchanged"` without requiring a read-model simulation rerun
- **AND** `useIsPortfolioDirty` reads the stored boolean in `O(1)` time.

### Requirement: Deterministic Simulation Hash Excluding Horizon

`src/store/utils/snapshot-hash.ts` SHALL compute a deterministic `simHash` over `(instruments, cashFlowRules, calculationAnchorDate)` explicitly excluding `horizonMonths`.

#### Scenario: Changing horizonMonths preserves simHash

- **WHEN** `setHorizonMonths` updates `workingDraft.horizonMonths` from `18` to `36`
- **THEN** `computeSimulationHash(workingDraft)` returns the exact same hash string
- **AND** `ProjectionCoordinator` does not trigger a simulation rerun.

### Requirement: Working Draft Persistence with Debounce and Lifecycle Flush

Draft edits to `workingDraft` SHALL debounce synchronous disk serialization (`JSON.stringify` + `setItem`) while guaranteeing immediate `flush()` on explicit lifecycle transitions so no user edits are lost.

#### Scenario: Explicit commit and app background flush

- **WHEN** a draft edit is pending in the persistence debounce timer and the user invokes `saveDraftAsBaseline`, `revertDraftToBaseline`, `replacePortfolio`, or `resetPortfolio`, OR the app enters background (`AppState` on native, `visibilitychange` to `"hidden"` or `pagehide` on web)
- **THEN** pending `workingDraft` state is flushed immediately to `syncStorage` before returning or suspending.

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
