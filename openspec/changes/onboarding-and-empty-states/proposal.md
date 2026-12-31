# Proposal

## Why

First-time users currently land on a developer placeholder on Overview and a generic placeholder on Maturities, Portfolio's empty state only offers adding an instrument without a backup-import entry point, the 404 screen does not follow the shared `EmptyState` design system, and unhandled render errors fall back to Expo Router's unstyled default error screen. Implementing the first-run onboarding experience, dedicated empty states across Overview, Portfolio, and Maturities, and branded 404 and root error-boundary recovery screens establishes cohesive, resilient entry and recovery states before building the full Overview projection dashboard and Maturities timeline.

## What Changes

- Replace the Overview route placeholder and temporary date-picker/popover dev controls with a dedicated Overview screen module (`src/features/overview/`) that renders the first-run onboarding empty state when `workingDraft.instruments` is empty (`Add first instrument` opening `InstrumentFormModal` directly on Overview, `ImportBackupButton` showing a temporary localized info toast with a `TODO` pointing to `app-settings-and-backup`, and three value-proposition highlights: Tax & Real Inflation, Maturity Drop-Off Alerts, and Expense Coverage) and a clean non-empty placeholder (`shell.placeholders.overview`) until `projection-dashboard` replaces it.
- Replace the Maturities route placeholder with a dedicated Maturities screen module (`src/features/maturities/`) that renders a dedicated empty state whenever no upcoming fixed-term deposit maturities exist (`term_deposit` instruments with timezone-free `CalendarDate` `YYYY-MM-DD` `maturityDate >= calculationAnchorDate` is empty - covering an empty portfolio, savings-only portfolios, and portfolios with only already-matured deposits), exposing `Add term deposit` (opening `InstrumentFormModal` directly on Maturities) and an empty-state subtitle, plus a clean non-empty placeholder (`shell.placeholders.maturities`) until `maturity-planning-ui` replaces it.
- Update Portfolio's empty instruments state (`EmptyPortfolioFallback`) to expose the shared `ImportBackupButton` alongside `Add first instrument`, while preserving the existing Portfolio zeroed summary, no-matches filter fallback, and Cash Flow Rules empty/orphaned fallbacks.
- Upgrade the 404 route (`src/app/+not-found.tsx` -> `src/features/app-shell/components/not-found-screen.tsx`) to use the shared `EmptyState` design system with an emblem icon, tabular `404` indicator, localized copy, and `Back to Overview` recovery action while remaining a standalone route without `WorkingDraftBar`.
- Add a custom root Expo Router `ErrorBoundary` (`src/features/app-shell/components/error-boundary-screen.tsx`, exported as `ErrorBoundary` from `src/app/_layout.tsx`) rendering a self-contained dark `EmptyState` recovery screen for uncaught render errors with a `Try again` retry action and localized copy reassuring that local data remains safe on the device.
- Add complete `en` and `ru` localization keys for Overview onboarding copy, highlights, Maturities empty state, temporary backup-import notice, and root error-boundary recovery.

### Out of Scope

- Full Overview projection dashboard, KPIs, charts, mode toggles, and upcoming maturities list (deferred to `projection-dashboard` and `mode-toggles-and-deltas`).
- Full Maturities timeline, risk summary, rollover planning, and before/after delta comparison (deferred to `maturity-planning-ui`).
- Real JSON backup file import/export, Zod backup validation UI, and Settings screen implementation (deferred to `app-settings-and-backup`).
- Changes to `WorkingDraftBar` visibility rules (`draft-controls-ui`), simulation engine logic, or read-model SQLite schema.

## Capabilities

### New Capabilities

- `onboarding-and-empty-states`: First-run Overview onboarding empty state (direct instrument creation, backup-import entry point, value highlights, empty header subtitle), dedicated Maturities empty state when no upcoming fixed-term maturities exist (direct term-deposit creation, empty header subtitle, anchor-date and savings-creation transitions), shared temporary backup-import feedback, and localized accessible empty-state presentation across Overview and Maturities.

### Modified Capabilities

- `portfolio-instruments-ui`: Extend the empty portfolio fallback requirement so an empty instruments state exposes `Import JSON backup` alongside `Add first instrument` without altering the zeroed summary, no-matches fallback, or cash-flow rules empty/orphaned behavior.
- `app-shell`: Add a root error-boundary recovery requirement for uncaught render errors (and align the existing 404 screen with the shared `EmptyState` component system).

## Impact

- Affected routes: `src/app/(tabs)/index.tsx`, `src/app/(tabs)/maturities.tsx`, and `src/app/+not-found.tsx` become thin Expo Router wrappers; `src/app/_layout.tsx` exports `ErrorBoundary`.
- New feature modules: `src/features/overview/` (onboarding empty state and screen shell ready for `projection-dashboard`) and `src/features/maturities/` (empty state, upcoming-maturity predicate, and screen shell ready for `maturity-planning-ui`).
- New shared/app-shell components: `src/components/import-backup-button.tsx`, `src/features/app-shell/components/not-found-screen.tsx`, and `src/features/app-shell/components/error-boundary-screen.tsx`.
- Modified modules: `src/features/portfolio/components/empty-states.tsx`, `src/features/portfolio/components/screen.test.tsx`, `src/features/app-shell/components/app-shell.test.tsx`, and `src/i18n/locales/en.ts` + `src/i18n/locales/ru.ts`.
- No new dependencies, no database schema changes, and no store schema changes.
