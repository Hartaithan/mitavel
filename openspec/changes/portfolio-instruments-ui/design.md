# Design

## Context

See [proposal.md](./proposal.md) for motivation and scope boundaries, and [spec.md](./specs/portfolio-instruments-ui/spec.md) for normative requirements.

Current repository state:

- `src/features/projection-engine/` is pure TypeScript with `runNativePortfolioProjection`, `runPortfolioProjection`, `validateInterestRouting`, `validateMaturityActions`, `validateCashFlowRules`, and `validateInstrumentInvariants`.
- `src/store/portfolio.ts` and `src/hooks/use-portfolio.ts` expose `workingDraft`, `savedBaseline`, precomputed `isDirty` / `draftStatusById`, and `usePortfolioActions()` (`addInstrument`, `updateInstrument`, `removeInstrument`, `overrideInstrumentBalance`), validated against `portfolioSnapshotSchema` with debounced `workingDraft` persistence and explicit/lifecycle `flush()`.
- `src/database/` and `src/features/read-model/` implement the CQRS disposable SQLite Read Store (`ReadModelRepository`), `ProjectionCoordinator` latest-wins materialization, and offline-first TanStack Query hooks (`usePortfolioSummary`, `usePortfolioInstruments`, `useFilterCounts`, `useReadModelStatus`) mounted inside `RootProvider` (`src/providers/root.tsx`).
- `src/ui/` contains the full `ui-primitives` library: core RNR primitives (`text.tsx`, `button.tsx`, `input.tsx`, `card.tsx`, `badge.tsx`, `switch.tsx`, `label.tsx`, `separator.tsx`, `collapsible.tsx`, `dialog.tsx`, `alert-dialog.tsx`, `select.tsx`, `toggle-group.tsx`, `popover.tsx`), Mitavel compound primitives (`sheet-modal.tsx`, `calendar-date-field.tsx`, `filter-chips.tsx`, `segmented-control.tsx`, `form-field.tsx`, `banner.tsx`, `inset-well.tsx`, `empty-state.tsx`, `section-header.tsx`, `calendar.tsx`), and the cross-platform Sonner toast facade (`toast.tsx` via `sonner-native` on iOS/Android, `toast.web.tsx` via `sonner` on Web) with root `<Toaster />` mounted in `src/app/_layout.tsx`.
- `src/features/app-shell/components/screen-container.tsx` provides the responsive scroll container, ambient glow, and mobile bottom-nav clearance.
- `src/app/(tabs)/portfolio.tsx` is currently a placeholder route.

Visual and interaction reference:

- Design tokens and patterns: `design/DESIGN.md` (Nocturnal Cobalt, dark-only, `tabular-nums`, `lucide-react-native`, `44x44px` touch targets, `en`/`ru` expansion budget).
- Screen mockup: `design/mockups/portfolio/index.html` (summary strip, filter pills + search, instrument cards, Add/Edit Instrument two-layer sheet, Force Balance Override sheet).

## Goals / Non-Goals

**Goals:**

- Deliver a responsive Mobile (`< 1024px`) and Desktop Web (`>= 1024px`) Portfolio instruments experience strictly aligned with `design/DESIGN.md` and `design/mockups/portfolio/index.html`.
- Keep all form state mapping, validation, target filtering, and balance-reconciliation calculations in pure, unit-tested TypeScript modules under `src/features/instrument-editor/utils/` and `src/features/balance-override/utils/`, while keeping `src/features/portfolio/` as a thin list UI consuming `src/features/read-model/hooks/`.
- Reuse engine validators (`validateInterestRouting`, `validateMaturityActions`, `validateProjectionInput`) so UI validation stays 100% consistent with engine and store invariants.
- Reuse the shared compound `src/ui/` primitives (`SheetModal`, `CalendarDateField`, `FilterChips`, `SegmentedControl`, `FormField`, `Card`, `Badge`, `Banner`, `Collapsible`, `Select`, `Switch`, `AlertDialog`, `EmptyState`, `InsetWell`, and `toast`) rather than introducing duplicate wrapper components under `src/components/`.
- Preserve clean extension seams for `cash-flows-ui`, `draft-controls-ui`, and `onboarding-and-empty-states` without implementing those slices prematurely.

**Non-Goals:**

- Modifying `src/features/projection-engine/` domain types or math, or changing `src/store/` persistence schemas.
- Implementing Cash Flow Rules UI (`cash-flows-ui`), Working Draft dirty bar or item-level draft badges (`draft-controls-ui`), or cross-screen onboarding empty states (`onboarding-and-empty-states`).
- Modifying existing `src/ui/` primitives.

## Decisions

### 1. Mockup-to-Component & Selector Architecture

Mapping `design/mockups/portfolio/index.html` regions to app modules:

| Mockup Region                                                                        | App Component / Module                                                                                                                                                       | Primitives & Data Sources                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| :----------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Route shell & header (`Portfolio`, subtitle counts, `+ Add Instrument`)              | `src/app/(tabs)/portfolio.tsx` (thin) -> `src/features/portfolio/components/screen.tsx` + `summary-section.tsx`, `instruments-section.tsx`, `modals.tsx`, `empty-states.tsx` | `screen.tsx`: `ScreenContainer`, `Button`, `useInstruments()`, `useCalculationAnchorDate()`, `useReadModelStatus()`, `useViewportLayout()`, `useT()`. `summary-section.tsx`: `usePortfolioSummary()`, `useDisplayCurrency()`. `instruments-section.tsx`: `usePortfolioInstruments({ filter, search })`, `useFilterCounts()`. `modals.tsx`: `InstrumentFormModal`, `BalanceOverrideModal`. `empty-states.tsx`: `EmptyState`, `ActivityIndicator`, `useT()` |
| Portfolio summary strip (`Active capital`, `Weighted nominal yield`, `Idle capital`) | `src/features/portfolio/components/portfolio-summary-strip.tsx`                                                                                                              | `Card`, `Badge`, `PortfolioSummaryReadModel` from `usePortfolioSummary()`, lifecycle counts derived from `useFilterCounts()` / `workingDraft.instruments`                                                                                                                                                                                                                                                                                                 |
| Type filter pills (`All`, `Deposits`, `Savings`, `Planned`) + search input           | `src/features/portfolio/components/instrument-filter-bar.tsx`                                                                                                                | `FilterChips` / `FilterChipsItem` (`src/ui/filter-chips.tsx`), `Input` (`src/ui/input.tsx`), `FilterCountsReadModel` from `useFilterCounts()`, local UI state (`filter`, `searchQuery`)                                                                                                                                                                                                                                                                   |
| Instrument card list + micro-sparkline (`react-native-svg`)                          | `src/features/portfolio/components/instrument-card.tsx` + `instrument-sparkline.tsx`                                                                                         | `Card`, `Badge`, `Button`, `PortfolioInstrumentRow` + `displayCurrency` from `usePortfolioInstruments()`, `workingDraft.instruments` lookup map (`instrumentsById`), `useT()`, `useFormatters()`                                                                                                                                                                                                                                                          |
| Two-layer Add/Edit Instrument sheet                                                  | `src/features/instrument-editor/components/instrument-form-modal.tsx` + `instrument-rules-section.tsx`                                                                       | `SheetModal`, `SegmentedControl`, `FormField`, `CalendarDateField`, `Collapsible`, `Select`, `Switch`, `Banner`, `AlertDialog`, `toast`, `usePortfolioActions()`, `useCalculationAnchorDate()`, `useDisplayCurrency()`, `useLocale()`, `useFormatters()`                                                                                                                                                                                                  |
| Force Balance Override sheet                                                         | `src/features/balance-override/components/balance-override-modal.tsx`                                                                                                        | `SheetModal`, `FormField`, `InsetWell`, `Banner`, `CalendarDateField`, `toast`, `usePortfolioActions().overrideInstrumentBalance`, `computeSimulatedBalanceOnDate()` (`runNativePortfolioProjection`)                                                                                                                                                                                                                                                     |

### 2. Composing Shared `src/ui/` Primitives and Sonner Toast Feedback

- **Decision**: Compose all modal sheets, date pickers, form controls, filter chips, banners, empty states, and transient notifications directly from the existing `src/ui/` library:
  - **Sheets & dismiss interception**: Use compound `SheetModal` (`src/ui/sheet-modal.tsx`, built on `@rn-primitives/dialog` with iOS `FullWindowOverlay`, Android `BackHandler`, and Web `Escape` handling) passing `onRequestClose` so nested delete/discard confirmations close first and unsaved form edits are guarded across backdrop tap, `Escape`, and Android hardware Back.
  - **Inline calendar inputs**: Use compound `CalendarDateField` (`src/ui/calendar-date-field.tsx`) inside both modal forms, passing `formatCalendarDate` from `useFormatters()`, `locale` from `useLocale()`, and engine `minDate`/`maxDate` bounds so calendars expand inline without clipping on narrow (`390px`) mobile sheets.
  - **Transient toast feedback (`sonner-native` / `sonner`)**: Call the imperative `toast` facade from `src/ui/toast` (rendered by the root `<Toaster />` in `src/app/_layout.tsx`) after committed mutations:
    - Instrument created -> `toast.success(t("portfolio.toast.instrumentCreated", { name }))`
    - Instrument updated -> `toast.success(t("portfolio.toast.instrumentUpdated", { name }))`
    - Instrument deleted -> `toast.success(t("portfolio.toast.instrumentDeleted", { name }))`
    - Balance override applied -> `toast.success(t("portfolio.toast.balanceOverridden", { name }))`
    - Unexpected store `RangeError` (defensive fallback) -> `toast.error(t("portfolio.toast.saveFailed"))`
- **Rationale**: Keeps the Portfolio feature strictly aligned with `openspec/specs/ui-primitives/spec.md`, avoids duplicating modal/date-field infrastructure under `src/components/`, and provides immediate non-blocking feedback matching `design/mockups/portfolio/index.html` without introducing local toast state or extra context providers.

### 3. Planned Instrument Representation, Mode Sync, and Matured Deposits

- **Decision**: Keep `ProjectionInstrument` unchanged (`"term_deposit" | "savings_account"`). Treat any instrument with `startDate > calculationAnchorDate` as `Planned` (hiding `Override`), and treat any term deposit with strictly `maturityDate < calculationAnchorDate` as `Matured` (displaying `Matured <date>`, hiding `Override`, and excluding it from the summary active count, matching `isPreAnchorMaturedDeposit`; `maturityDate === calculationAnchorDate` remains active). The `Deposits` filter includes all `term_deposit` instruments with `startDate <= calculationAnchorDate` (including `Matured`). List ordering is executed deterministically in SQLite (`status_rank ASC`, grouping `Active -> Planned -> Matured`, then `opening_balance_display DESC, name_lower ASC, instrument_id ASC`).
- **Form behavior**:
  - Currency options come strictly from `CURRENCY_CODES` (`src/constants/currencies.ts`), for which `validateFxRateTable` guarantees a positive FX rate in `fxRates`.
  - The 2-way kind selector (`Term Deposit` / `Savings`) maps 1-to-1 to `ProjectionInstrument["kind"]`, with live editing state modeled as a flat `InstrumentFormDraft` governed by `INSTRUMENT_FIELD_CONFIG` (`layer`, `appliesTo`, `clearsErrors`, `resetOnKindChange`) inside a headless Zustand `createInstrumentFormStore`, normalized to a strict discriminated-union `ProjectionInstrument` on validation/submit:
    - `Term Deposit` -> `kind: "term_deposit"`, defaults `startDate = calculationAnchorDate`, `balanceAnchorDate = calculationAnchorDate`, `maturityDate = +6 months` (in create mode).
    - `Savings` -> `kind: "savings_account"`, defaults `accrualBasis = "daily_balance"`, `payoutSchedule = { kind: "first_day_of_month" }`, `replenishable = true`, `partialWithdrawalAllowed = true`, `interestRouting = { kind: "capitalize" }` (in create mode; in edit mode converts `at_maturity` payout schedules to `first_day_of_month`).
  - `Planned` is derived directly from `startDate > calculationAnchorDate` (no separate 3rd mode tab or hidden `uiCache`). Picking a future `startDate` automatically syncs `balanceAnchorDate = startDate` (and advances `maturityDate` to `startDate + 6 months` for term deposits if `maturityDate <= startDate`); moving `startDate` back on or before `calculationAnchorDate` resets `balanceAnchorDate` to `calculationAnchorDate` when leaving the planned state.
  - `name` is optional: whitespace-only values are trimmed and persisted as `undefined`, rendered via a localized fallback label based on `kind`.
- **Alternative considered**: Adding `kind: "planned"` to `ProjectionInstrument`. Rejected because the engine, Zod schema, and `portfolio-store-and-draft-state` spec already model planned instruments via `startDate > calculationAnchorDate` and `balanceAnchorDate === startDate`.

### 4. Engine-Aligned Validation, Cross-Instrument Errors, and Reference Checks

- **Decision**: Align all form options and validation directly with `src/features/projection-engine/` rather than mockup placeholder strings:
  - `payoutSchedule`: `first_day_of_month`, `last_day_of_month`, `day_of_month` (shows integer `1..31` input), and `at_maturity` (term deposit only).
  - `accrualBasis` (savings only): `daily_balance`, `min_monthly_balance` (when `min_monthly_balance` is selected, automatically sets and locks `payoutSchedule` to `first_day_of_month` with a short explanation).
  - `interestRouting`: `capitalize`, `transfer` (target picker filtered to `id !== currentId`, same currency, `replenishable === true`, and non-cyclic), `withdraw`.
  - `maturityAction` (term deposit only): `withdraw`, `transfer` (target picker filtered to `id !== currentId`, same currency, `replenishable === true`, open on `maturityDate`), `rollover` (target picker filtered to `id !== currentId`, same currency, `startDate === maturityDate`, plus optional custom positive rollover amount).
  - Before calling `addInstrument` / `updateInstrument`, run a pure two-phase `validateInstrumentForm()` pipeline: Phase 1 validates field syntax/ranges (including the 120-month lower bound on `balanceAnchorDate`, finite non-scientific decimals, and annual rate `<= 1000%`) and builds a valid `ProjectionInstrument` (failing early without dummy fallbacks on field errors); Phase 2 runs `validateInterestRouting`, `validateMaturityActions`, and `validateCashFlowRules` on the candidate portfolio array, followed by a defensive `try/catch` around `validateInstrumentInvariants` so any invariant mismatch surfaces as a form-level error instead of throwing.
  - **Scoped cross-instrument & cash-flow errors**: Filter `validateInterestRouting` / `validateMaturityActions` results strictly to errors involving `candidate.id` (`sourceInstrumentId === candidate.id || targetInstrumentId === candidate.id || cyclePath?.includes(candidate.id)`) so pre-existing dangling links left after deleting another instrument never block editing unrelated instruments. Also validate `workingDraft.cashFlowRules` targeting `candidate.id` (rejecting currency mismatch, disabling `replenishable` when an `inflow` rule targets it, or disabling `partialWithdrawalAllowed` when an `outflow` rule targets it). Any error affecting a dependent instrument or cash-flow rule renders in a dedicated **form-level error banner** inside `InstrumentFormModal` naming the affected entity.
  - **Delete reference check**: `findInstrumentReferences(snapshot, targetId)` inspects `instruments` (`interestRouting`, `maturityAction`) and `cashFlowRules` (`targetInstrumentId`) so delete confirmation warns about all dependent links. `removeInstrument` intentionally leaves dangling links for safe engine fallback rather than cascading deletes.
- **Rationale**: Prevents invalid states from ever throwing uncaught `RangeError`s from the store and guarantees 100% parity between UI rules and simulation engine rules.

### 5. Force Balance Override Simulated Balance Calculation

- **Decision**: Implement a pure helper `computeSimulatedBalanceOnDate({ snapshot, instrumentId, targetDate, fallbackSourceName })` in `src/features/balance-override/utils/override-balance.ts` returning a discriminated result (`{ kind: "exact"; balance: number } | { kind: "approximate"; balance: number; excludedSourceNames: readonly string[] } | { kind: "unavailable_before_anchor" }`):
  - When `targetDate < instrument.balanceAnchorDate`, return `{ kind: "unavailable_before_anchor" }`. The modal hides the reconciliation delta and shows a neutral notice explaining that no simulated balance exists prior to the instrument's current anchor date, while still allowing the user to apply the override within `[startDate, calculationAnchorDate]`.
  - When `targetDate === instrument.balanceAnchorDate`, return `{ kind: "exact", balance: instrument.balance }` directly without running the engine.
  - When `targetDate > instrument.balanceAnchorDate` (up to `calculationAnchorDate`), sanitize a projected snapshot before calling `runNativePortfolioProjection` at `calculationAnchorDate: targetDate, horizonMonths: 1`: exclude any _other_ instrument whose `balanceAnchorDate > targetDate` or `startDate > targetDate` (and any cash-flow rules targeting excluded instruments). Check whether any excluded instrument with `startDate <= targetDate < balanceAnchorDate` routes interest or maturity into `instrumentId`; if so, return `{ kind: "approximate", balance, excludedSourceNames }` so the modal warns the user that newer-anchored incoming sources were excluded, otherwise return `{ kind: "exact", balance }`.
- **Rationale**: Guarantees the "Calculated on `<date>`" figure uses the exact same `actual/365` / `actual/366` accrual, payout, and incoming-routing math as the main projection engine in native currency (no FX dependencies), without duplicating accrual math, crashing on unrelated instruments, or silently omitting newer-anchored incoming payouts.

### 6. Micro-Sparkline Series and SQLite Search

- **Sparkline (`InstrumentSparkline`)**: Consumes `row.sparklinePoints` and `row.sparklineTrend` precomputed in SQLite (`rm_instrument_metrics.sparkline_points_json` / `sparkline_trend`) over a fixed 18-month window independent of `workingDraft.horizonMonths`. Trend color is derived from balance movement: `positive` when balance grows across active months (compounding / incoming transfers), `nominal` when steady or naturally maturing to `0` at `maturityDate`, and `negative` only when balance declines prior to maturity (e.g., outflows). If fewer than 2 points exist (or all points are `0`), renders a flat horizontal baseline stroke without division-by-zero.
- **SQLite search (`usePortfolioInstruments`)**: Filtering and search execute in SQLite via `queryPortfolioInstruments({ filter, search })` using `INSTR(search_text_lower, :searchLower) > 0` over `${name} ${currency}` (normalized `.toLowerCase().trim()`), matching wildcard characters (`%`, `_`) literally and keeping `src/features/portfolio/` free of in-memory projection/filter loops.

### 7. Responsive Layout & Styling Conventions

- **Mobile (`< 1024px`)**:
  - Summary strip: 2-column grid (`Active capital` spans 2 columns on top; `Weighted nominal yield` and `Idle capital` sit side by side below).
  - Filter bar: `FilterChips` (`src/ui/filter-chips.tsx`, single-row horizontal scroll with `min-h-11` touch targets and active semantic styling) stacked above the `Input` search field.
  - Instrument cards: compact stacked `Card` layout with `tabular-nums`, `shrink-0` on numeric columns to absorb 20-30% longer `ru` labels, micro-sparkline (`44x18px` `react-native-svg` `<Polyline>`), and 2-column `Override` / `Edit` action buttons (`min-h-[44px]` touch target).
  - Modals: `SheetModal` (`src/ui/sheet-modal.tsx`) bottom sheet with fixed `SheetModalHeader` / `SheetModalFooter`, scrollable `SheetModalBody`, built-in iOS keyboard handling, and `onRequestClose` dismiss guard (canceling open delete confirmation first on `Escape`/backdrop/Android Back, and guarding unsaved form edits).
- **Desktop Web (`>= 1024px`)**:
  - Summary strip: 12-column row (`5` / `4` / `3` split matching `design/mockups/portfolio/index.html`).
  - Filter bar: single horizontal row (`FilterChips` left, `w-64` search input right).
  - Instrument cards: horizontal top row (identity left, sparkline + right-aligned balance/monthly yield right) and bottom metadata + compact `Override` / `Edit` row.
  - Modals: `SheetModal` centered dialog (`max-w-lg` for Instrument form, `max-w-md` for Force Balance Override via `SheetModalContent className`) with `Escape` key and backdrop dismiss via `onRequestClose`.
- **Draft & Future Slice Seams**:
  - All mutations go through `usePortfolioActions()` onto `workingDraft` (persisted automatically).
  - `InstrumentCard` accepts an optional `draftStatus?: "new" | "edited"` prop for `draft-controls-ui` to wire later.
  - `PortfolioScreen` renders a clean vertical stack ready for `cash-flows-ui` to append the Cash Flow Rules section beneath the instrument list.

## Risks / Trade-offs

- **Keystroke latency during search/filter** -> Mitigation: Search and filtering run in local SQLite via `usePortfolioInstruments({ filter, search })` with TanStack Query (`staleTime: Infinity`, `placeholderData: keepPreviousData`), never re-running the simulation engine.
- **Calling `runNativePortfolioProjection` when changing `anchorDate` in Force Balance Override** -> Mitigation: Run `computeSimulatedBalanceOnDate` only when `anchorDate` is a valid ISO date within bounds (`useMemo` keyed on `[workingDraft, instrumentId, anchorDate]`); `horizonMonths: 1` completes in sub-millisecond time.
- **Day-of-month / decimal input ergonomics across iOS, Android, and Web (`en` `.` vs `ru` `,`)** -> Mitigation: Parse numeric inputs with a pure helper (`parseDecimalInput`) that accepts both `.` and `,` decimal separators, strips whitespace, rejects scientific notation (`e`/`E`) and non-finite values, and caps annual rate at `<= 1000%`.
- **Orphaned routing/maturity/cash-flow links when deleting a referenced instrument** -> Mitigation: Compute dependent references via `findInstrumentReferences(snapshot, targetId)` and surface an explicit localized warning inside the delete confirmation step explaining that dependent links will safely fall back in the engine without blocking future edits to unrelated instruments.
