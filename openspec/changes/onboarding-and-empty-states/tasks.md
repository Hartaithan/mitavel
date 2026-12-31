# Tasks

## 1. Shared Localization and Backup Import Entry Point

- [x] 1.1 Add `backup`, `errorBoundary`, `overview`, and `maturities` keys to `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts`, create `src/components/import-backup-button.tsx` emitting a temporary English `toast.info(...)` placeholder with a `// todo(app-settings-and-backup)` comment, add `src/components/import-backup-button.test.tsx` verifying `en`/`ru` labels and toast emission, and verify `src/i18n/i18n.test.ts` and `npm run check` pass.

## 2. Overview First-Run Onboarding

- [ ] 2.1 Create `src/features/overview/components/onboarding-empty-state.tsx` (`OverviewOnboardingEmptyState` with `Add first instrument`, `ImportBackupButton`, and three capability highlights) and `src/features/overview/components/screen.tsx` (`OverviewScreen` mounting `InstrumentFormModal` at the screen root, rendering the onboarding empty state when `instruments.length === 0`, and rendering `shell.placeholders.overview` with a `// todo(projection-dashboard)` marker otherwise); replace `src/app/(tabs)/index.tsx` with a thin `<OverviewScreen />` wrapper and verify no leftover `Popover` or `CalendarDateField` dev controls remain in `src/app/(tabs)/index.tsx`; add `src/features/overview/components/screen.test.tsx` covering empty onboarding, direct modal create/dismiss, backup-import toast, non-empty transition, dirty `WorkingDraftBar` continuity, and `ru` localization, and verify `npm run check` passes.

## 3. Portfolio Empty State Alignment

- [ ] 3.1 Update `EmptyPortfolioFallback` in `src/features/portfolio/components/empty-states.tsx` to render `ImportBackupButton` alongside `Add first instrument` with responsive compact/desktop button layout while preserving zeroed summary, no-matches fallback, and cash-flow rules empty/orphaned fallbacks; update `src/features/portfolio/components/screen.test.tsx` to assert `Import JSON backup` visibility, toast behavior, and `ru` localization, and verify `npm run check` passes.

## 4. Maturities Dedicated Empty State

- [ ] 4.1 Create `src/features/maturities/utils/maturity-predicates.ts` (`hasUpcomingTermDeposits` comparing timezone-free `CalendarDate` `YYYY-MM-DD` `maturityDate >= calculationAnchorDate`) with `src/features/maturities/utils/maturity-predicates.test.ts` covering empty, savings-only, already-matured (`maturityDate < calculationAnchorDate`), exact boundary (`maturityDate === calculationAnchorDate`), and upcoming active/planned term deposits; create `src/features/maturities/components/empty-state.tsx` and `src/features/maturities/components/screen.tsx` (mounting `InstrumentFormModal` at the screen root and rendering `shell.placeholders.maturities` with a `// todo(maturity-planning-ui)` marker when non-empty); update `src/app/(tabs)/maturities.tsx` to render `<MaturitiesScreen />`; add `src/features/maturities/components/screen.test.tsx` covering empty/savings-only/matured-only states, `calculationAnchorDate` changes and baseline revert transitions, direct term-deposit creation, creating a savings account from the Maturities sheet, dirty `WorkingDraftBar` continuity, and `ru` localization, and verify `npm run check` passes.

## 5. Custom 404 and Root Error Boundary Recovery Screens

- [ ] 5.1 Extract `NotFoundScreenContent` into `src/features/app-shell/components/not-found-screen.tsx` using the shared `EmptyState` design system (`Compass` icon, tabular `404`, localized title/description, `Back to Overview` link) with `src/app/+not-found.tsx` as a thin wrapper; create `src/features/app-shell/components/error-boundary-screen.tsx` (`AppErrorBoundary` with self-contained dark `EmptyState` layout, `role="alert"`, localized copy, and safe `Try again` retry handler) and export `AppErrorBoundary as ErrorBoundary` from `src/app/_layout.tsx`; add unit/component tests in `src/features/app-shell/components/error-boundary-screen.test.tsx` and update `src/features/app-shell/components/app-shell.test.tsx` covering `en`/`ru` 404 and error-boundary rendering, retry invocation (including rejected promise safety), and absence of `WorkingDraftBar` on standalone 404, and verify `npm run check` passes.
