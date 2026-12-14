# Design

## Context

See `proposal.md` for motivation and scope, and `specs/portfolio-store-and-draft-state/spec.md` for behavioral requirements.

Current repository state:

- `src/features/projection-engine/` is complete for Phase 2 (core accrual, maturity rollovers/transfers, cash-flow rules, and multi-currency portfolio projection) and is strictly pure TypeScript with zero React, Expo, Zustand, Zod, or storage imports.
- `src/store/settings.ts` currently holds an unpersisted in-memory Zustand store (`useSettingsStore`) with `locale`, `displayCurrency`, and `fxRates`.
- `zustand` (`^5.1.0`) is installed; `zod` and `expo-sqlite` are not yet installed.
- `tests/setup.ts` auto-resets Zustand stores between tests via `tests/mocks/zustand.ts`, and `jest-expo` resolves `.native.ts` extensions by default.

## Goals / Non-Goals

**Goals:**

- Provide a single synchronous storage abstraction (`SyncKeyValueStorage`) across iOS/Android (`expo-sqlite/kv-store` sync API) and Web (`window.localStorage`), with safe degradation when storage throws or is unavailable.
- Validate all persisted and imported portfolio/settings data through versioned Zod schemas that are compile-time verified against pure engine and currency/i18n types.
- Support explicit sequential schema migrations (`v -> v + 1`) and non-throwing fallback recovery for corrupted or future-version payloads.
- Persist both `savedBaseline` and `workingDraft` synchronously in `usePortfolioStore` so edits survive restarts, `isDirty` is derived deterministically, and `saveDraftAsBaseline` / `revertDraftToBaseline` are atomic.
- Persist `useSettingsStore` through the exact same storage and Zod migration pipeline without breaking existing `currency` or `i18n` contracts.
- Expose store factories (`createPortfolioStore`, `createSettingsStore`) accepting injectable dependencies (`storage`, plus `now` clock for portfolio defaults) so restart/rehydration and date-default tests run deterministically without global state bleed.

**Non-Goals:**

- Any UI components, forms, draft bar, or settings screens (Phase 3 / Phase 5).
- Calculation mode state for tax, inflation, or expenses overlay (Phase 4).
- JSON file export/import UI or file-system/share-sheet adapters (Phase 5; this change only provides the reusable pure snapshot validation/migration helpers).
- Modifying `src/features/projection-engine/` math, types, or purity boundaries.
- Automatic advancing of a saved `calculationAnchorDate` to "today" when reopening the app weeks/months later (deferred as a product UX decision for Phase 3/5; stored `calculationAnchorDate` stays explicit and deterministic).

## Decisions

### 1. Platform Storage via Metro File Extensions + Safe Memory Fallback

- **Choice**: Create `src/store/storage/sync-storage-core.ts` (`SyncKeyValueStorage` + `createMemoryStorage()` + `createSafeSyncStorage()`), `sync-storage.native.ts` (`expo-sqlite/kv-store` `Storage.getItemSync` / `setItemSync` / `removeItemSync`), `sync-storage.web.ts` (`window.localStorage`), and `sync-storage.ts` (TypeScript/Node fallback exporting `syncStorage: SyncKeyValueStorage`). Each adapter catches I/O, security, and quota errors, degrades to an in-memory map, and exposes a synchronous `isUnavailable()` signal (or reports failure to the persistence helper) so stores surface `storageUnavailable: boolean` rather than failing silently.
- **Rationale**: Expo's Metro bundler automatically picks `.native.ts` on iOS/Android and `.web.ts` on Web, while `sync-storage.ts` ensures `tsc --noEmit` resolves `@/store/storage/sync-storage` cleanly with zero `tsconfig.json` hacks. Surfacing `storageUnavailable` lets Phase 3/5 UI warn the user when browser private mode or quota errors prevent persistence.
- **Alternatives considered**:
  - `AsyncStorage` / async SQLite: rejected because async hydration introduces startup flash/race conditions with initial renders and contradicts `docs/architecture.md` (unified synchronous storage).
  - `MMKV`: rejected because it requires a custom native dev client and breaks Expo Go compatibility.
  - `expo-sqlite` on web via WASM: rejected because it requires COOP/COEP headers and adds WASM bundle weight; `window.localStorage` is native and synchronous on web.

### 2. Versioned Envelopes, Sequential Migrations, Backup Preservation & Forward-Compatible FX Rates

- **Choice**: Store each persisted slice inside a versioned JSON envelope (`{ schemaVersion: 1, ...payload }`) under stable unversioned keys `mitavel.portfolio` and `mitavel.settings`, with companion backup keys `mitavel.portfolio.backup` and `mitavel.settings.backup`. Implement a pure generic sequential runner `runVersionedMigration<T>()` in `src/store/schema/migrations.ts` that:
  1. Checks that `raw` is a plain object with an integer `schemaVersion >= 1`.
  2. Rejects `schemaVersion > currentVersion` as `fallback` (`unsupported_version`).
  3. Runs step functions `migrations[v]` sequentially from `raw.schemaVersion` up to `currentVersion`; if any intermediate `migrations[v]` step is missing, returns `fallback` (`missing_migration`).
  4. Validates the final payload with the current Zod schema (`safeParse`); on failure, returns `fallback` (`schema_invalid`).
  5. Returns a discriminated `MigrationResult<T>` (`{ kind: "ok", data } | { kind: "migrated", fromVersion, toVersion, data } | { kind: "fallback", reason }`).
- **Backup on fallback and migration**:
  - On fallback (`corrupt_json`, `schema_invalid`, `unsupported_version`, `missing_migration`, or `fx_rates_invalid`), copy the raw string to `<key>.backup` if no backup already exists, and report `backupCreated: boolean` inside `recoveryStatus`.
  - On successful migration (`migrated`), copy the pre-migration raw string to `<key>.backup` if no backup already exists, then immediately write the validated migrated envelope to the primary key so subsequent startups load at the current version with `recoveryStatus: { kind: "none" }`. If the write fails, retain the migrated state in memory and set `storageUnavailable: true`.
- **Settings recovery tiers & forward-compatible `fxRates`**:
  1. Valid `baseCurrency === DEFAULT_FX_RATES.baseCurrency` and `rates[baseCurrency] === 1`, with missing newly registered currencies or extra removed currency keys: silently merge valid positive finite rates onto `DEFAULT_FX_RATES.rates` (ignoring removed keys), keeping `recoveryStatus: { kind: "none" }` and creating no backup.
  2. Invalid `locale` or `displayCurrency` in an otherwise valid envelope: fall back only that field to its default (`"en"` / `"RUB"`), preserving valid fields with `recoveryStatus: { kind: "none" }` and no backup.
  3. Invalid `fxRates` (rate `<= 0`/non-finite, mismatched or removed `baseCurrency`, or `rates[baseCurrency] !== 1`) in a valid envelope: preserve valid `locale` and `displayCurrency`, reset only `fxRates` to `DEFAULT_FX_RATES`, copy the raw payload to `mitavel.settings.backup` (if none exists), and set `recoveryStatus: { kind: "recovered", reason: "fx_rates_invalid", backupCreated }`.
  4. Unreadable JSON, invalid envelope, `unsupported_version`, or `missing_migration`: full reset to defaults, backup raw payload, and set `recoveryStatus: { kind: "recovered", reason, backupCreated }`.
- **Rationale**: Stable unversioned keys allow in-place schema upgrades, backup keys prevent irreversible local-first data loss on the first user edit after recovery, and merging `fxRates` preserves currency-registry extensibility.
- **Alternatives considered**:
  - Relying solely on Zustand `persist` built-in `version`/`migrate` without Zod: rejected because Zustand does not validate field shapes or domain invariants on hydrated data and silently merges partial/corrupted objects.
  - Strict all-keys `fxRates` validation requiring a manual schema bump per added currency: rejected because it is fragile and would reset user settings if a currency is added without a migration.

### 3. Compile-Time Alignment Between Zod Schemas and Pure Engine Types

- **Choice**: Define Zod schemas in `src/store/schema/` (`calendar-date.ts`, `portfolio-schema.ts`, `settings-schema.ts`) and verify structural compatibility with `ProjectionInstrument`, `CashFlowRule`, `FxRateTable`, `CurrencyCode`, and `Locale` via TypeScript `satisfies z.ZodType<DomainType>` assertions.
  - Use `z.custom<CalendarDate>(isValidCalendarDate)` for `CalendarDate` (template literal `${number}-${number}-${number}`) so Zod 4 narrows the output type cleanly without `z.string().refine()` type-mismatch errors.
  - Reuse pure engine validators (`isValidCalendarDate`, `MIN_HORIZON_MONTHS`, `MAX_HORIZON_MONTHS`, `validateProjectionInput`, `assertValidCashFlowRules`) and currency/locale registries (`CURRENCY_CODES`, `LOCALES`) instead of duplicating calendar math, cash-flow rule validation, or hardcoded unions.
  - Wrap `validateProjectionInput` and `assertValidCashFlowRules` inside Zod `.superRefine()` (`try/catch` forwarding the caught `RangeError.message` into `ctx.addIssue(...)`) so `safeParse` always returns structured validation issues instead of throwing, while store mutations convert the first `safeParse` error message into a thrown `RangeError`. This guarantees every accepted `PortfolioSnapshot` satisfies all anchor-relative date bounds and cash-flow invariants while still allowing missing, cyclic, or non-replenishable routing/maturity references handled by UI validation and simulation-engine runtime fallback.
- **Rationale**: `src/features/projection-engine/` remains 100% pure TypeScript with zero Zod imports, while `src/store/` is guaranteed to never accept a snapshot that crashes `runPortfolioProjection`.
- **Alternatives considered**:
  - Generating engine types from `z.infer<typeof ...>`: rejected because it would couple `src/features/projection-engine/` to `zod`, violating the pure-core boundary.
  - Validating instruments in isolation without `calculationAnchorDate`: rejected because it permits snapshots that pass Zod but throw `RangeError` during live projection.

### 4. Persisted Working Draft vs Saved Baseline, Recovery Status & Mutation Semantics

- **Choice**: Both `usePortfolioStore` and `useSettingsStore` expose uniform persistence status fields alongside domain state (with granular hooks in `src/hooks/use-portfolio.ts` and `src/hooks/use-settings-persistence.ts` so `src/hooks/use-currency.ts` stays focused on currency concerns):
  - `recoveryStatus: PersistenceRecoveryStatus` (discriminated union):
    - `{ readonly kind: "none" }`
    - `{ readonly kind: "migrated"; readonly fromVersion: number; readonly toVersion: number }`
    - `{ readonly kind: "recovered"; readonly reason: PersistenceFallbackReason; readonly backupCreated: boolean }` where `PersistenceFallbackReason = "corrupt_json" | "schema_invalid" | "unsupported_version" | "missing_migration" | "fx_rates_invalid"`
  - `storageUnavailable: boolean` (non-persisted; `true` when storage read/write fell back to memory).
  - `clearRecoveryStatus(): void` to dismiss the transient banner once acknowledged.
- **Portfolio state & derived `isDirty`**:
  - `savedBaseline: PortfolioSnapshot` and `workingDraft: PortfolioSnapshot` are persisted together in `mitavel.portfolio`.
  - `isDirty` is derived deterministically via `arePortfolioSnapshotsEqual(workingDraft, savedBaseline)` (never stored as a mutable boolean). Snapshots are normalized on validation/write, omitted and `undefined` optional properties compare equal (so `isDirty` never flips across JSON round-trips), and array element order in `instruments` and `cashFlowRules` is significant.
- **Defaults & deterministic clock**:
  - Empty initial `PortfolioSnapshot`: `{ instruments: [], cashFlowRules: [], calculationAnchorDate: now(), horizonMonths: DEFAULT_HORIZON_MONTHS }` where `DEFAULT_HORIZON_MONTHS = 18` and `now` defaults to `getTodayCalendarDate()` (injectable via `createPortfolioStore({ storage, now })` so tests never flake near midnight).
- **Domain Mutations on `workingDraft`**:
  - All mutations validate the resulting candidate `PortfolioSnapshot` through the Zod schema (which runs `validateProjectionInput` and `assertValidCashFlowRules` in `.superRefine()`) before calling `set()`, throwing `RangeError` with the first validation issue message on failure without mutating state.
  - `saveDraftAsBaseline()` and `revertDraftToBaseline()` short-circuit as a no-op (neither calling `set()` nor writing to storage) when `isDirty` is already `false`, avoiding unnecessary subscriber re-renders and I/O.
  - `addInstrument(instrument)` / `addCashFlowRule(rule)`: throws `RangeError` on duplicate `id` or invalid snapshot.
  - `updateInstrument(instrument)` / `updateCashFlowRule(rule)`: full replacement of the entry matching `id` (valid `kind` changes are allowed; unknown `id` throws `RangeError`).
  - `removeInstrument(id)` / `removeCashFlowRule(id)`: removes the matching entry without cascading edits to other instruments/rules; unknown `id` is a safe no-op.
  - `overrideInstrumentBalance(instrumentId, balance, balanceAnchorDate)`: updates `balance` and `balanceAnchorDate` on the target instrument and validates the full candidate snapshot via `validateProjectionInput` (rejecting unknown `id`, negative/non-finite balance, `balanceAnchorDate > calculationAnchorDate`, `balanceAnchorDate < startDate`, future `balanceAnchorDate !== startDate`, or >120-month roll-forward gap).
  - `setCalculationAnchorDate(date)` / `setHorizonMonths(horizonMonths)` / `replacePortfolio(snapshot, options?)`: validate the resulting snapshot through schema + `validateProjectionInput` and throw `RangeError` on failure without mutating state.
- **Alternatives considered**:
  - Partial-patch `updateInstrument(id, patch)`: rejected because partial updates interact poorly with discriminated unions (`term_deposit` vs `savings_account`) under strict TypeScript.
  - Moving `fxRates` into `PortfolioSnapshot`: rejected because `openspec/specs/currency/spec.md` specifies `useSettingsStore` as the owner of `displayCurrency` and `fxRates`.

### 5. Dedicated Synchronous Persistence Helper & Test Isolation

- **Choice**: Implement a dedicated synchronous persistence helper (`src/store/storage/persistence.ts`) used directly by `createPortfolioStore` and `createSettingsStore` instead of Zustand's `persist` middleware:
  - On store creation, `loadPersistedState()` synchronously reads `<key>`, runs `JSON.parse` + `runVersionedMigration`, copies the raw string to `<key>.backup` on fallback or migration (if no backup exists), immediately writes migrated data back to `<key>` (keeping migrated state in memory with `storageUnavailable: true` if that write fails), never overwrites `<key>` on full fallback, and returns `{ data, recoveryStatus, storageUnavailable }` directly as the store's initial state.
  - On explicit domain mutations, `savePersistedState()` synchronously serializes `{ schemaVersion, ...data }` to `<key>` and updates `storageUnavailable` if the write degrades to memory.
  - In `tests/setup.ts`, mock `expo-sqlite/kv-store` with an in-memory `Map<string, string>`, and in `afterEach` call `resetAllStores()` first and clear the mock storage map strictly **after** `resetAllStores()` so store resets cannot leak defaults into the next test's storage.
- **Rationale**: A small custom synchronous helper (~80 lines) avoids Zustand `persist`'s `{ state, version }` double-wrapping, eliminates closure workarounds needed to inject `recoveryStatus` / `storageUnavailable` into initial state, prevents unwanted auto-writes on fallback recovery, and keeps startup 100% synchronous.
- **Alternatives considered**:
  - Zustand `persist` middleware with custom `PersistStorage` + `partialize` + `onRehydrateStorage`: rejected because Zustand `persist` cannot cleanly populate `recoveryStatus` during `getItem` without external mutable closures and writes back automatically after migration/rehydration.

## Risks / Trade-offs

- **Risk**: `jest-expo` resolves `.native.ts` by default, which imports `expo-sqlite/kv-store` (a native module unavailable in Node Jest).
  → **Mitigation**: Mock `expo-sqlite/kv-store` in `tests/setup.ts` using an in-memory map cleared **after** `resetAllStores()` in `afterEach`, and test both `sync-storage.native.ts` and `sync-storage.web.ts` explicitly in dedicated unit tests.
- **Risk**: Persisting `workingDraft` on every keystroke if future UI forms call store mutations on every character typed.
  → **Mitigation**: Store actions are atomic and synchronous over small JSON payloads (<10 KB for typical portfolios), and Phase 3 form UIs hold local form state until blur/submit.
- **Risk**: Multiple open browser tabs on web writing to `window.localStorage` concurrently use last-write-wins semantics and can overwrite each other's drafts.
  → **Mitigation**: Acceptable for MVP single-user local-first usage; cross-tab `storage` event synchronization can be added in a future web polish iteration if needed.
- **Risk**: Corrupted or future-version storage being overwritten when the user makes their first edit after recovery, or a second distinct corruption event not overwriting an existing `<key>.backup`.
  → **Mitigation**: Preserve the earliest unrecovered raw payload in `<key>.backup` (without overwriting an existing backup) and surface `recoveryStatus` with `backupCreated: boolean`. Retaining only the first backup is an intentional MVP trade-off; inspecting or clearing `<key>.backup` is deferred to Phase 5 (`app-settings-and-backup`).

## Open Questions

- **Advancing `calculationAnchorDate` over time**: Should future UI offer a one-tap prompt to roll `calculationAnchorDate` forward to today when reopening a saved portfolio from an earlier date, or keep it strictly manual? Safe to decide in Phase 3 (`projection-dashboard` / `draft-controls-ui`) without changing the store contract.
