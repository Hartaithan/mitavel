# Proposal

## Why

The simulation engine (`rollovers-and-cashflows-engine`), persisted portfolio write store (`portfolio-store-and-draft-state`), CQRS read model (`projection-read-model`), shared UI primitives (`ui-primitives`), and Portfolio Instruments UI (`portfolio-instruments-ui`) are implemented, while the `Portfolio` screen still has no UI to manage scheduled cash-flow rules. Users need a responsive Cash Flows UI on the `Portfolio` screen to view, create, edit, and delete recurring and one-off contribution and withdrawal rules on `workingDraft` with live recalculation and full engine-aligned capability and schedule validation.

## What Changes

- Add a `Cash Flow Rules` section below the instrument list on `PortfolioScreen` (aligned with `design/DESIGN.md` and `design/mockups/portfolio/index.html`), displaying the rule count, deterministic rule list, direction indicator (`+` contribution / `-` withdrawal), rule label (or localized fallback), schedule summary (one-off date or recurring cadence with optional day-of-month and date bounds), target instrument name (plus a clear warning badge when a target is missing or incompatible), signed amount formatted in the target instrument's native currency, and an `Edit` action per rule.
- Add `Add Cash Flow` entry points in the `Cash Flow Rules` section header (all viewports) and the `Portfolio` screen header (tablet/desktop viewports matching `design/mockups/portfolio/index.html`), and include the cash-flow rule count in the Portfolio header subtitle when the portfolio is non-empty.
- Add an Add/Edit Cash Flow Rule sheet (`src/features/cash-flow-editor/`) built on `SheetModal`, `SegmentedControl`, `Select`, `CalendarDateField`, `FormField`, `Banner`, `AlertDialog`, and a headless local Zustand form store (`createCashFlowFormStore`) supporting:
  - Direction (`Contribution` / `Withdrawal`), optional rule label, schedule kind (`Recurring` / `One-off`), recurring cadence (`Weekly`, `Biweekly`, `Monthly`, `Quarterly`, `Annual`), positive finite amount in the selected target instrument's currency, capability-filtered target instrument selection (`replenishable` for contributions; `partialWithdrawalAllowed` for withdrawals), calendar date inputs (`date` for one-off; `startDate` and optional inclusive `endDate` for recurring), and optional `dayOfMonth` (`1..31`) for month-based cadences (`monthly`, `quarterly`, `annual`).
  - Inline localized validation aligned with `assertValidCashFlowRules` and `validateCashFlowRules` without mutating `workingDraft` on error, unsaved-changes discard confirmation on dismiss, and destructive delete with confirmation in edit mode.
- Add a clean empty-rules fallback inside the `Cash Flow Rules` section when no cash-flow rules exist yet (including clear guidance when no instruments currently support contributions or withdrawals).
- Trigger localized transient toast feedback via `src/ui/toast` upon creating, updating, or deleting a cash-flow rule on `workingDraft`, keeping validation errors inline.
- Add complete `en` and `ru` localization keys for Cash Flow Rules UI, form fields, cadence/schedule summaries, validation messages, and toast notifications.
- **Explicitly Out of Scope (handled by subsequent roadmap slices)**:
  - Global Working Draft dirty bar (`Save baseline` / `Revert`) and item-level `New` / `Edited` draft badges (`draft-controls-ui`; `CashFlowRow` exposes an optional `draftStatus` prop seam for later wiring).
  - Cross-screen onboarding and polished empty-state illustrations (`onboarding-and-empty-states`).
  - Overview projection dashboard (`projection-dashboard`), maturity planning (`maturity-planning-ui`), and calculation modes (`tax-mode`, `inflation-mode`, `expenses-overlay-mode`).
  - Changes to `src/features/projection-engine/`, `src/store/` schemas/actions, `src/database/` tables, or `src/ui/` primitives.

## Capabilities

### New Capabilities

- `cash-flows-ui`: Portfolio screen cash-flow rule management UI covering the Cash Flow Rules list section, rule metadata and dangling/incompatible target warnings, Add/Edit/Delete Cash Flow Rule modal with full recurring and one-off schedule and capability validation, dismiss/discard protection, transient toast feedback, and `en`/`ru` localization.

### Modified Capabilities

<!-- None - existing engine, store, read-model, and portfolio-instruments-ui requirements remain unchanged. -->

## Impact

- **Feature Modules**: Adds `src/features/cash-flow-editor/` (headless form store, pure validation/mapping/target-filtering utilities, modal components, and co-located `*.test.ts`); extends `src/features/portfolio/` (`screen.tsx`, `modals.tsx`, `models/portfolio.ts`, plus new `cash-flows-section.tsx`, `cash-flow-row.tsx`, and cash-flow formatting/sorting helpers).
- **Store & Engine Integration**: Consumes existing `useCashFlowRules`, `useInstruments`, `useCalculationAnchorDate`, `useWorkingDraft`, and `usePortfolioActions` (`addCashFlowRule`, `updateCashFlowRule`, `removeCashFlowRule`) from `src/hooks/use-portfolio.ts`, and pure validators (`validateCashFlowRules`, `assertValidCashFlowRules`) from `src/features/projection-engine/utils/cash-flow-schedule.ts`.
- **Shared Primitives**: Composes existing `src/ui/` primitives (`SheetModal`, `CalendarDateField`, `SegmentedControl`, `Select`, `Card`, `Badge`, `Banner`, `AlertDialog`, `Button`, `EmptyState`, `toast`) and `src/features/form/` components (`FormTextField`, `FormSelectField`, `FormDateField`, `FormErrorMessage`).
- **Localization**: Extends `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts` with cash-flow UI keys.
