# Design

## Context

See [proposal.md](./proposal.md) for motivation and scope boundaries, and [spec.md](./specs/cash-flows-ui/spec.md) for normative requirements.

Current repository state:

- `src/features/projection-engine/models/cash-flow.ts` and `src/features/projection-engine/utils/cash-flow-schedule.ts` define `CashFlowRule`, `CashFlowDirection` (`"contribution" | "withdrawal"`), `CashFlowCadence` (`"weekly" | "biweekly" | "monthly" | "quarterly" | "annual"`), `CashFlowSchedule` (`one_off` | `recurring` with optional `endDate` and `dayOfMonth`), `assertValidCashFlowRules`, and `validateCashFlowRules`.
- `src/store/portfolio.ts` and `src/hooks/use-portfolio.ts` already expose `useCashFlowRules()`, `useInstruments()`, `useCalculationAnchorDate()`, `useWorkingDraft()`, and `usePortfolioActions()` (`addCashFlowRule`, `updateCashFlowRule`, `removeCashFlowRule`), backed by `cashFlowRuleSchema` and debounced draft persistence.
- `src/features/read-model/coordinator.ts` listens to `simHash` (which includes `cashFlowRules`) and automatically rematerializes SQLite projections whenever a cash-flow rule is added, updated, or removed.
- `src/features/portfolio/` implements the Portfolio screen (`screen.tsx`, `summary-section.tsx`, `instruments-section.tsx`, `modals.tsx`, `empty-states.tsx`, `models/portfolio.ts`), with a vertical stack (`View className="gap-5 lg:gap-6"`) explicitly prepared to append the Cash Flow Rules section beneath `InstrumentsSection`.
- `src/features/form/` provides reusable form primitives (`FormTextField`, `FormSelectField`, `FormDateField`, `FormErrorMessage`, `parseDecimalInput`, `FormError`).
- `src/features/instrument-editor/` establishes the exact architecture for headless local Zustand form stores (`createStore`), mount-per-session `SheetModal` + `FormStoreProvider` inside `SheetModalContent` (required for native `@rn-primitives/portal` context isolation), `DiscardChangesDialog`, and `Delete*Dialog`.
- `src/ui/` provides `SheetModal`, `CalendarDateField`, `SegmentedControl`, `Select`, `Card`, `Badge`, `Banner`, `AlertDialog`, `Button`, `EmptyState`, and cross-platform `toast`.

Visual and interaction reference:

- Design tokens and patterns: `design/DESIGN.md` (Nocturnal Cobalt, dark-only, `tabular-nums`, `lucide-react-native`, `44x44px` touch targets, `en`/`ru` expansion budget, platform-adaptive overlays).
- Screen mockup: `design/mockups/portfolio/index.html` (`renderHeader`, `renderCashFlowsSection`, `renderCashFlowModal`).

## Goals / Non-Goals

**Goals:**

- Deliver a responsive Mobile (`< 1024px`) and Desktop Web (`>= 1024px`) Cash Flow Rules list and Add/Edit/Delete sheet strictly aligned with `design/DESIGN.md` and `design/mockups/portfolio/index.html`, while exposing the full engine schedule and capability model.
- Isolate cash-flow editing logic in a dedicated feature slice (`src/features/cash-flow-editor/`) mirroring `src/features/instrument-editor/` (headless Zustand store, pure field transitions/parsers/validators, portal-safe `SheetModal` session), while keeping `src/features/portfolio/` focused on list composition.
- Reuse `validateCashFlowRules` / `assertValidCashFlowRules` and `src/features/form/` components so validation and form ergonomics stay 100% consistent with the engine and instrument editor.
- Expose a clean optional `draftStatus?: "new" | "edited"` seam on `CashFlowRow` so `draft-controls-ui` can wire item-level draft highlights without refactoring the list.

**Non-Goals:**

- Modifying `src/features/projection-engine/`, `src/store/`, `src/database/`, or `src/ui/` primitives.
- Implementing the global Working Draft dirty bar or wiring `draftStatus` badges (`draft-controls-ui`).
- Implementing cross-screen onboarding illustrations (`onboarding-and-empty-states`).

## Decisions

### 1. Mockup-to-Component & Store Architecture

Mapping `design/mockups/portfolio/index.html` regions to app modules:

| Mockup Region                                                         | App Component / Module                                                                                      | Primitives & Data Sources                                                                                                                        |
| :-------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| Header subtitle (`active · planned · rules`) + `Add Cash Flow` button | `src/features/portfolio/components/screen.tsx`                                                              | `ScreenContainer`, `Button` (`!isMobile`, `>= 768px`), `useCashFlowRules()`, `useInstruments()`, `useViewportLayout()`, `useT()`                 |
| `Cash Flow Rules (N)` card section + empty fallback                   | `src/features/portfolio/components/cash-flows-section.tsx`                                                  | `Card`, `Button`, `EmptyState`, `useCashFlowRules()`, `instrumentsById`, `useT()`                                                                |
| Individual cash-flow rule row (direction, label, schedule, amount)    | `src/features/portfolio/components/cash-flow-row.tsx` + `src/features/portfolio/utils/cash-flow-display.ts` | `Icon` (`ArrowUpRight` / `ArrowDownRight`), `Badge` (missing/incompatible target warning), `Button` (`Edit`), `useFormatters()`, `useT()`        |
| Modal router (`create` / `edit` / `override` + cash-flow modes)       | `src/features/portfolio/components/modals.tsx` + `src/features/portfolio/models/portfolio.ts`               | Extends `PortfolioModalState` union with `create_cash_flow` and `edit_cash_flow` (`ruleId`), renders `CashFlowFormModal`                         |
| Add/Edit Cash Flow Rule sheet + dialogs                               | `src/features/cash-flow-editor/components/cash-flow-form-modal.tsx` + `cash-flow-form-fields.tsx` + dialogs | `SheetModal`, `SegmentedControl`, `FormTextField`, `FormSelectField`, `FormDateField`, `Banner`, `AlertDialog`, `toast`, `usePortfolioActions()` |

### 2. Aligning Mockup Simplifications with Full Simulation Engine Semantics

- **Decision**: Support the complete `CashFlowRule` domain model rather than the mockup's simplified `Monthly` / `One-off` and `Replenishable`-only subset:
  - **Direction**: `SegmentedControl` with `Contribution (+)` (`"contribution"`) and `Withdrawal (-)` (`"withdrawal"`).
  - **Schedule kind**: `SegmentedControl` with `Recurring` (`"recurring"`) and `One-off` (`"one_off"`).
  - **Recurring cadence**: When `scheduleKind === "recurring"`, render a `FormSelectField` for `cadence`: `Weekly`, `Biweekly`, `Monthly`, `Quarterly`, `Annual` (default `"monthly"`).
  - **Dates**:
    - `one_off`: single `FormDateField` (`date`, defaulting to `calculationAnchorDate`).
    - `recurring`: `startDate` (`FormDateField`, defaulting to `calculationAnchorDate`) + optional `endDate` (`FormDateField` with clear button so users can remove an end date once set, constrained with `minDate={startDate}`).
  - **Optional `dayOfMonth`**: Shown only when `scheduleKind === "recurring"` and `cadence` is `"monthly"`, `"quarterly"`, or `"annual"`. Blank means "use `startDate` day" (`undefined` in `RecurringCashFlowSchedule`); when entered, validated as integer `1..31`, with concise helper copy noting that days `29..31` clamp to the last day of shorter months (matching `cash-flow-schedule.ts`). Automatically omitted from the submitted payload for `weekly`, `biweekly`, and `one_off`.
  - **Schedule-kind draft preservation**: Switching between `Recurring` and `One-off` preserves the other mode's in-session date inputs in `CashFlowFormDraft` so accidental toggles do not lose typed values, while `isCashFlowDraftDirty` and payload construction evaluate strictly the fields active for the current `scheduleKind` and `cadence` (matching `appliesTo` scoping in `instrument-editor`).
  - **Target instrument filtering**: Filter `workingDraft.instruments` strictly by direction capability:
    - `contribution` -> `instrument.capabilities.replenishable === true`
    - `withdrawal` -> `instrument.capabilities.partialWithdrawalAllowed === true`
      Include planned future-starting instruments (`startDate > calculationAnchorDate`) that satisfy the capability flag, while excluding pre-anchor matured deposits (`kind === "term_deposit" && maturityDate < calculationAnchorDate`, which are already inactive in the engine) from selection for new rules. If an existing rule already targets a missing, capability-incompatible, or pre-anchor matured instrument, keep the rule editable with an explicit warning until re-targeted or deleted.
    - **Direction change behavior**: When the user switches `direction` and the currently selected `targetInstrumentId` no longer satisfies the new direction's capability, clear `targetInstrumentId` to `""` (never silently substituting another instrument or currency) and surface an inline notice prompting the user to select a compatible target.
  - **Currency inheritance**: A `CashFlowRule` has no separate `currency` field; it inherits `targetInstrument.currency`. The amount field label dynamically displays the selected target's currency code (e.g., `Amount (RUB)` or `Amount (USD)`), falling back to generic `Amount` when no target is selected.
- **Alternative considered**: Limiting the UI to `monthly` and `one_off` only to match the HTML mockup literally. Rejected because the engine, Zod schema, and `rollovers-and-cashflows-engine` spec already support all 5 recurring cadences, `endDate`, `dayOfMonth`, and `partialWithdrawalAllowed` withdrawals, and restricting the UI would make persisted rules uneditable or inconsistent.

### 3. Headless Form Store, Validation Pipeline, and Portal Boundary

- **Decision**: Mirror `src/features/instrument-editor/` conventions:
  - Create a flat `CashFlowFormDraft` (`name`, `direction`, `targetInstrumentId`, `amount`, `scheduleKind`, `cadence`, `date`, `startDate`, `endDate`, `dayOfMonth`) managed by a headless vanilla Zustand store (`createCashFlowFormStore` in `src/features/cash-flow-editor/store/cash-flow-form-store.ts`).
  - Instantiate the store inside `CashFlowFormSession` (mounted only when `open` is `true`, keyed by `rule?.id ?? "create"`), pass `store` to `CashFlowFormStoreProvider` **inside** `SheetModalContent` (respecting native `@rn-primitives/portal` context isolation), and read `store.getState().requestClose()` in `SheetModal`'s `onRequestClose`.
  - Keep `DiscardChangesDialog` and `DeleteCashFlowDialog` inside `CashFlowFormStoreProvider` so `requestClose()` closes any open confirmation dialog first before checking `isCashFlowDraftDirty(initialDraft, draft)`. Confirming `Delete` calls `removeCashFlowRule(rule.id)` directly without running `validateCashFlowForm`, ensuring rules with missing or incompatible targets can always be deleted.
  - Because `usePortfolioActions()` mutations (`addCashFlowRule`, `updateCashFlowRule`, `removeCashFlowRule`) are synchronous and throw `RangeError` on invariant violations, wrap commits in `try/catch`: on success emit `toast.success` using the normalized rule name (or localized fallback) and close the sheet; on unexpected error emit `toast.error` and keep the sheet open without mutating `workingDraft`.
  - Implement a pure two-phase `validateCashFlowForm()` in `src/features/cash-flow-editor/utils/cash-flow-form-validation.ts`:
    - Phase 1: Parse `amount` via `parseDecimalInput` (accepting `.` and `,`, rejecting scientific notation, `<= 0`, non-finite), validate `targetInstrumentId` presence, validate ISO dates (`date` or `startDate` + optional `endDate >= startDate`), and validate optional `dayOfMonth` (`1..31` integer for month-based cadences). Trim blank `name` to `undefined`.
    - Phase 2: Build the candidate `CashFlowRule`, run `validateCashFlowRules([candidate], snapshot.instruments)` to verify target existence and capability flags (`missing_target`, `target_not_replenishable`, `withdrawal_not_allowed`), and wrap `assertValidCashFlowRules([candidate])` in a defensive `try/catch` so no uncaught `RangeError` can escape the UI.
  - Keep pure store/utils modules free of `t()` / `getFormatters()` calls by returning `FormError` (`TranslationKey` + params) rendered via `<FormErrorMessage />`.
- **Rationale**: Reuses proven patterns from `instrument-editor`, avoids React Compiler anti-patterns (no `useEffect` reset hacks, primitive selectors only), and keeps validation 100% unit-testable in Node without mounting React components.

### 4. Deterministic Rule Ordering, Dangling Targets, and Empty States

- **Decision**:
  - Order rules in `CashFlowsSection` via a pure comparator `sortCashFlowRulesForDisplay(rules, instrumentsById)`: recurring rules before one-off rules, then `contribution` before `withdrawal`, then resolved display label ascending (case-insensitive), then `id` ascending. The optional `draftStatus?: "new" | "edited"` seam prop is purely visual and does not affect sorting or delete availability.
  - Evaluate each rule's target status via `validateCashFlowRules(rules, instruments)` (indexed by `ruleId`) plus pre-anchor matured check (`maturityDate < calculationAnchorDate`): if a rule has a `missing_target`, `target_not_replenishable`, `withdrawal_not_allowed`, or matured-target issue, render a warning `Badge` (`variant="warning"` or `"negative"`) with priority ahead of any `draftStatus` badge so broken targets are never masked. When `targetInstrument` is missing, format the signed amount as a plain signed decimal (no currency symbol) so we never fabricate a wrong currency.
  - **Empty-state behavior**:
    - When `instruments.length === 0 && cashFlowRules.length === 0`: `PortfolioScreen` renders `EmptyPortfolioFallback` (existing behavior; `CashFlowsSection` is hidden because rules require instruments).
    - When `instruments.length === 0 && cashFlowRules.length > 0` (edge case after deleting the last instrument): still render `CashFlowsSection` below `EmptyPortfolioFallback` so orphaned rules remain visible and deletable!
    - When `instruments.length > 0 && cashFlowRules.length === 0`: render `CashFlowsSection` with a compact empty fallback inside the card. If at least one instrument is `replenishable` or `partialWithdrawalAllowed`, show the `Add Cash Flow` CTA; if zero instruments have either capability, show calm explanatory copy noting that enabling `Replenishable` or `Partial withdrawal` on an instrument unlocks cash-flow rules.

### 5. Responsive Layout & Localization

Breakpoints follow the single source of truth in `src/constants/breakpoints.ts` (`TABLET_BREAKPOINT = 768` / `md:`, `DESKTOP_BREAKPOINT = 1024` / `lg:`, and `useViewportLayout().isMobile` for `< 768px`):

- **Mobile (`< 768px`, `isMobile === true`)**:
  - Header keeps `+ Add` for Instrument (single primary CTA to avoid header crowding on `390px`); `Cash Flow Rules` section header provides `+ Add` button with `>= 44px` hit target.
  - Rule rows stack metadata cleanly on the left (`min-w-0 flex-1`) and signed amount + `Edit` button on the right (`shrink-0 items-end`), using `tabular-nums` so 20-30% longer `ru` labels wrap cleanly without clipping amounts.
  - `CashFlowFormModal` opens as a bottom sheet (`SheetModal`) with `CalendarDateField` nested bottom sheets and `Select` bottom-sheet picker (zero layout shift).
- **Tablet & Desktop (`>= 768px`, `isMobile === false` / `>= 1024px` `lg:`)**:
  - Portfolio screen header displays secondary `Add Cash Flow` button (`ArrowLeftRight` icon) beside primary `Add Instrument` button (matching `design/mockups/portfolio/index.html`).
  - `CashFlowFormModal` renders as a bottom sheet on `< 1024px` Web and a centered dialog (`lg:max-w-md`) on Desktop Web (`>= 1024px`) with `Escape` and backdrop dismiss routed through `onRequestClose`.
- **Toast feedback** (using normalized rule name or localized fallback):
  - Created -> `toast.success(t("cashFlows.toast.created", { name }))`
  - Updated -> `toast.success(t("cashFlows.toast.updated", { name }))`
  - Deleted -> `toast.success(t("cashFlows.toast.deleted", { name }))`
  - Unexpected store failure -> `toast.error(t("cashFlows.toast.saveFailed"))`

## Risks / Trade-offs

- **User deletes an instrument referenced by an existing cash-flow rule** -> Mitigation: `CashFlowsSection` detects missing targets via `validateCashFlowRules`, displays a warning badge and neutral signed amount without crashing, and allows opening `Edit` to re-target or delete the rule.
- **Clearing an optional `endDate` in `CalendarDateField`** -> Mitigation: Provide an explicit inline `Clear` action alongside the optional `endDate` `FormDateField` whenever `endDate` is non-empty, keeping `CalendarDateField` itself unmodified.
- **Long Russian cadence/schedule summaries on narrow `390px` viewports** -> Mitigation: Use concise `ru` cadence labels (`Еженедельно`, `Раз в 2 нед.`, `Ежемесячно`, `Ежеквартально`, `Ежегодно`, `Разово`), `flex-wrap` on metadata, and `shrink-0 tabular-nums` on the right-aligned amount column.
