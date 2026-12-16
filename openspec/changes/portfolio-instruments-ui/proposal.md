# Proposal

## Why

The pure simulation engine (`core-accrual-engine`, `rollovers-and-cashflows-engine`), persisted portfolio store (`portfolio-store-and-draft-state`), design tokens, shared compound UI primitives (`ui-primitives`), localization, and responsive app shell are now in place, while the `Portfolio` screen still renders a placeholder. Users need a complete, responsive Portfolio Instruments UI to inspect, filter, search, create, edit, delete, and force-override balances on term deposits, savings accounts, and planned future-starting instruments directly against the live `workingDraft` store.

## What Changes

- Replace the placeholder `src/app/(tabs)/portfolio.tsx` route with a thin route composing a new `src/features/portfolio/` feature module aligned with `design/DESIGN.md` and `design/mockups/portfolio/index.html`.
- Add a Portfolio summary header strip displaying live projection-derived metrics anchored at `calculationAnchorDate`: active capital with monthly passive income run rate, weighted nominal yield with per-currency breakdown, and idle capital (`0%`).
- Add single-row horizontally scrollable instrument type filter pills (`All`, `Deposits`, `Savings`, `Planned`) with live counts using `FilterChips` (`src/ui/filter-chips.tsx`) and a real-time search input filtering by name, currency, routing summary, and instrument type.
- Add responsive instrument cards showing kind/status badges, annual rate, maturity/start/perpetual metadata, native balance (plus display-currency equivalent with manual FX rate for foreign currencies), live monthly passive income, trend micro-sparkline, interest routing and payout/accrual summary, balance anchor date, capability badges (`Replenishable`, `Partial withdrawal`), and `Override` / `Edit` actions.
- Add a two-layer Add/Edit Instrument sheet built on shared `SheetModal` (`src/ui/sheet-modal.tsx`) and `CalendarDateField` (`src/ui/calendar-date-field.tsx`) primitives, with always-visible primary fields (type selector for Term Deposit / Savings / Planned, name, currency, balance, annual rate, balance anchor date, start/maturity dates) and a collapsible `Payouts & Rules` section (payout schedule, savings accrual basis, interest routing, term-deposit maturity action, capability switches) with smart defaults, inline domain/routing/maturity validation, and destructive delete with confirmation.
- Add a Force Balance Override sheet built on `SheetModal` and `CalendarDateField` for active instruments showing the live engine-calculated balance on the selected anchor date, actual balance input, signed reconciliation delta (`+/-`), and anchor date selection constrained to engine invariants.
- Trigger localized transient toast feedback via the shared cross-platform `toast` facade (`src/ui/toast`, backed by `sonner-native` on iOS/Android and `sonner` on Web) upon creating, updating, deleting an instrument, or applying a force balance override.
- Add complete `en` and `ru` localization keys for the Portfolio instruments UI, forms, and toast notifications.
- **Explicitly Out of Scope (handled by subsequent roadmap slices)**:
  - Cash flow rules section and Add/Edit Cash Flow sheet (`cash-flows-ui`).
  - Global Working Draft dirty bar (`Save baseline` / `Revert`) and item-level `Edited` / `New` draft badges (`draft-controls-ui`).
  - Dedicated first-run onboarding and full cross-screen empty-state illustrations (`onboarding-and-empty-states`; this change includes only a minimal empty/no-results fallback with an `Add Instrument` or `Clear filters` action so the screen remains usable with zero instruments).
  - Maturity timeline / before-after rollover delta workbench (`maturity-planning-ui`), Overview projection dashboard (`projection-dashboard`), and calculation modes (`tax-mode`, `inflation-mode`, `expenses-overlay-mode`).
  - Manual transaction ledgers, light theme, or automatic FX feeds (non-goals for MVP).

## Capabilities

### New Capabilities

- `portfolio-instruments-ui`: Portfolio screen instrument management UI covering summary metrics, type filtering and search, instrument cards with routing/capability metadata, two-layer Add/Edit/Delete instrument form with engine-aligned validation and inline calendar date inputs, Force Balance Override with live reconciliation delta, and transient toast feedback for key mutations.

### Modified Capabilities

<!-- None - existing engine, store, design-system, currency, i18n, and app-shell requirements remain unchanged. -->

## Impact

- **UI Routes & Shared Primitives**: Updates `src/app/(tabs)/portfolio.tsx`; consumes existing `src/ui/` compound primitives (`SheetModal`, `CalendarDateField`, `FilterChips`, `SegmentedControl`, `FormField`, `Card`, `Badge`, `Banner`, `Collapsible`, `Select`, `Switch`, `AlertDialog`, `EmptyState`, `InsetWell`, and cross-platform `toast`).
- **New Feature Module**: Adds `src/features/portfolio/` (`components/`, `hooks/`, `models/`, `utils/`, and co-located `*.test.ts`).
- **Localization**: Extends `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts` with `portfolio.*` keys.
- **Store & Engine Integration**: Consumes existing `useWorkingDraft`, `useCalculationAnchorDate`, `usePortfolioActions` (`addInstrument`, `updateInstrument`, `removeInstrument`, `overrideInstrumentBalance`), `useDisplayCurrency`, `useFxRates`, `useDisplayMoney`, `runPortfolioProjection`, `validateInterestRouting`, and `validateMaturityActions` with zero changes to `src/features/projection-engine/` purity, `src/ui/` primitives, or store schemas.
