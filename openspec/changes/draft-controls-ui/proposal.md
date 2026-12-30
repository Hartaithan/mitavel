# Proposal

## Why

Users can already create, edit, delete, and force-override instruments and cash-flow rules on the persisted `workingDraft`, and the store already maintains `savedBaseline`, `isDirty`, and `draftStatusById`. However, there is currently no UI to see that unsaved draft changes exist across app restarts, commit the working draft as the new baseline, discard draft edits back to the saved baseline, or spot which individual instruments and cash-flow rules were added or modified in the current draft.

## What Changes

- Add a global `WorkingDraftBar` rendered across all four primary destination screens (`Overview`, `Portfolio`, `Maturities`, `Settings`) whenever `workingDraft` differs from `savedBaseline` (including after app restart or browser reload), showing a warning indicator, localized status text, a `Revert` action, and a `Save baseline` action.
- Add a destructive confirmation `AlertDialog` when activating `Revert` so users explicitly confirm discarding unsaved draft edits before `revertDraftToBaseline` runs, while `Save baseline` commits immediately via `saveDraftAsBaseline`; both actions emit localized transient toast feedback.
- Mount the global `WorkingDraftBar` directly in the shared `ScreenContainer` for non-standalone routes (directly below the screen title header and above any screen-specific `banner` slot), keeping standalone routes such as `+not-found` free of draft chrome without duplicating banner wiring in every screen.
- Extend `usePortfolioStore` write-time dirty-state computation (`computeDraftDirtyState`) to precompute `cashFlowDraftStatusById` (`"unchanged" | "new" | "edited"`) synchronously alongside `draftStatusById`, and expose an `O(1)` `useCashFlowDraftStatus(ruleId)` selector hook.
- Wire precomputed item-level draft indicators (`New` / `Edited` badges and warning surface highlights) into `InstrumentCard` and `CashFlowRow` in `Portfolio`, while keeping missing/incompatible target warnings on `CashFlowRow` visually dominant ahead of draft highlight styling, and extract a shared `DraftStatusBadge` component so upcoming `Maturities` and `Overview` lists reuse the exact same indicator contract.
- Add localized English (`en`) and Russian (`ru`) copy for the draft bar subtitle, revert confirmation dialog, toast confirmations, and item-level `New` / `Edited` badges.

### Out of Scope

- Full `Maturities` screen timeline and rollover comparison UI (deferred to `maturity-planning-ui`; `Maturities` receives the global `WorkingDraftBar` now and will reuse `DraftStatusBadge` + `useInstrumentDraftStatus` in `maturity-planning-ui`).
- First-run onboarding and dedicated empty-state polish across screens (deferred to `onboarding-and-empty-states`).
- Overview dashboard charts, KPIs, and mode toggles (deferred to `projection-dashboard` and `mode-toggles-and-deltas`).
- Settings screen controls, JSON backup export/import, and destructive Reset Portfolio confirmation flow (deferred to `app-settings-and-backup`).
- Per-field diff viewer, undo/redo history stack, or multi-branch draft comparison (Post-MVP).

## Capabilities

### New Capabilities

- `draft-controls-ui`: Global working-draft control bar (persisted dirty visibility across primary screens, `Save baseline`, confirmed `Revert`, transient toast feedback, localization, responsive layout, accessibility) and shared item-level draft status indicators (`New` / `Edited` badges and warning highlights).

### Modified Capabilities

- `portfolio-store-and-draft-state`: Precompute `cashFlowDraftStatusById` (`"unchanged" | "new" | "edited"`) synchronously on write alongside `draftStatusById` and expose `useCashFlowDraftStatus`.
- `app-shell`: Automatically surface the global working-draft bar in non-standalone `ScreenContainer` headers when `isDirty` is `true`, while preserving the screen-level `banner` slot and standalone route exclusion.
- `portfolio-instruments-ui`: Render precomputed `New` / `Edited` badges and warning surface highlights on `InstrumentCard` rows while unsaved draft changes exist.
- `cash-flows-ui`: Render precomputed `New` / `Edited` badges and warning surface highlights on `CashFlowRow` entries while preserving target-warning visual priority.

## Impact

- `src/store/models/portfolio.ts`, `src/store/utils/snapshot-equality.ts`, `src/store/portfolio.ts`, `src/hooks/use-portfolio.ts`: Add `DraftItemStatus` / `cashFlowDraftStatusById` precomputation and `useCashFlowDraftStatus` selector hook.
- `src/features/draft-controls/`: New feature slice owning `WorkingDraftBar`, `RevertDraftConfirmDialog`, and reusable `DraftStatusBadge` (with co-located tests).
- `src/features/app-shell/components/screen-container.tsx`: Integrate `WorkingDraftBar` into non-standalone screen containers without modifying Expo Router route files.
- `src/features/portfolio/components/`: Wire `useInstrumentDraftStatus` and `useCashFlowDraftStatus` into `InstrumentCard` / `CardIdentitySection` and `CashFlowRow` (removing unused/duplicate local `CashFlowDraftStatus` type in favor of store `DraftItemStatus`).
- `src/i18n/locales/en.ts`, `src/i18n/locales/ru.ts`: Add `draft.*` localization keys for bar subtitle, badges, revert confirmation dialog, and toast messages.
- Zero changes to `src/features/projection-engine/` or `src/database/`.
