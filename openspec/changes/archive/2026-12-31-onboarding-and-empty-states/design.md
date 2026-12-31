# Design

## Context

See [proposal.md](./proposal.md) for motivation and scope.

Current codebase state:

- `src/app/(tabs)/index.tsx` currently renders `shell.placeholders.overview` alongside temporary developer test controls (`Popover` and `CalendarDateField`).
- `src/app/(tabs)/maturities.tsx` currently renders only `shell.placeholders.maturities`.
- `src/app/+not-found.tsx` currently renders a minimal `404` layout directly inside the route file without using `EmptyState` compound primitives.
- `src/app/_layout.tsx` does not export a custom Expo Router `ErrorBoundary`, so unhandled render errors fall back to Expo Router's default screen.
- `src/features/portfolio/components/empty-states.tsx` already implements `EmptyPortfolioFallback` (with `Add first instrument`), `NoMatchesFallback` (`Clear filters`), `ErrorFallback`, and `ReadErrorBanner`, while `src/features/portfolio/components/cash-flows-section.tsx` implements `CashFlowsEmptyFallback` (both eligible-target and no-eligible-target variants) and preserves orphaned rules when all instruments are removed.
- `src/ui/empty-state.tsx` provides the compound `EmptyState` primitives (`EmptyState`, `EmptyStateIcon`, `EmptyStateTitle`, `EmptyStateDescription`, `EmptyStateActions`), `src/ui/toast.tsx` / `src/ui/toast.web.tsx` provide cross-platform `toast.info(...)`, and `src/features/instrument-editor/components/instrument-form-modal.tsx` provides the standalone `InstrumentFormModal` (which already defaults to `term_deposit` on create).
- `ScreenContainer` (`src/features/app-shell/components/screen-container.tsx`) automatically renders `WorkingDraftBar` below the title header whenever `workingDraft` differs from `savedBaseline`, and omits it when `standalone` is set (such as `+not-found`).
- All domain dates (`CalendarDate` in `src/features/projection-engine/models/calendar-date.ts`) are timezone-free ISO calendar date strings (`YYYY-MM-DD`), matching `classifyInstrumentLifecycle` in `src/features/portfolio/utils/instrument-predicates.ts`.

Design system and mockup references:

- `design/DESIGN.md` (Empty, Error & Shortfall States; Iconography; Responsive structure; Accessibility & QA Checklist).
- `design/mockups/overview/index.html` (`renderEmptyState` and empty header subtitle).
- `design/mockups/portfolio/index.html` (`renderEmptyState` with `Add first instrument` and `Import JSON backup`).
- `design/mockups/maturities/index.html` (`renderEmptyState` with `Add term deposit` and empty header subtitle).

## Goals / Non-Goals

**Goals:**

- Establish clean `src/features/overview/` and `src/features/maturities/` feature slices and move 404/error-boundary UI into `src/features/app-shell/components/` so `src/app/` routes and layouts remain thin wrappers.
- Compose existing `src/ui/` primitives (`EmptyState*`, `Button`, `Icon`, `Text`, `toast`) and `InstrumentFormModal` in full alignment with `docs/code-style.md` (anti-formal decomposition, minimal APIs, no exported types from runtime files, narrow Zustand selectors, canonical Tailwind scale classes).
- Centralize the `Import JSON backup` button and temporary toast notice in a single shared component (`src/components/import-backup-button.tsx`) so `app-settings-and-backup` can replace it in one place.
- Derive empty-state conditions synchronously from `workingDraft` (`useInstruments`, `useCalculationAnchorDate`) using canonical `CalendarDate` (`YYYY-MM-DD`) comparisons with zero loading flicker and zero changes to the SQLite read model.
- Provide a self-contained root `ErrorBoundary` that works even when providers inside `RootProvider` fail to render.
- Maintain full `en`/`ru` localization, mobile/desktop responsiveness, and `WorkingDraftBar` continuity when `workingDraft` is dirty.

**Non-Goals:**

- Implementing Overview KPIs, charts, mode toggles, or upcoming maturities list (`projection-dashboard`, `mode-toggles-and-deltas`).
- Implementing Maturities timeline, risk summary, or rollover deltas (`maturity-planning-ui`).
- Implementing JSON backup import/export or Settings UI (`app-settings-and-backup`).
- Modifying `src/features/projection-engine/`, `src/database/`, or `src/store/` schemas.

## Decisions

### 1. Screen-Level Imperative `InstrumentFormModalController` on Overview and Maturities

- **Decision**: Encapsulate the open/closed modal state inside a reusable `InstrumentFormModalController` (`src/features/instrument-editor/components/instrument-form-modal-controller.tsx`) exposing `InstrumentFormModalHandle` (`open(instrument?)` / `close()`) via React 19 `ref` prop + `useImperativeHandle`. Both `OverviewScreen` and `MaturitiesScreen` hold `useRef<InstrumentFormModalHandle>(null)` and mount `<InstrumentFormModalController ref={addModalRef} />` at the screen root (outside the `{isEmpty && ...}` branch), rather than storing local `useState` on the screen or navigating to `/portfolio`.
- **Rationale**:
  - Per `AGENTS.md` (Modals & portals), `InstrumentFormModal` is a stateful modal session (`InstrumentFormSession`) that creates a fresh Zustand form store on mount and requires `onRequestClose` tied to `store.getState().requestClose()` for unsaved-changes confirmation. An uncontrolled `<SheetModalTrigger>` cannot guard close via session-local store state without keeping a stale store mounted or resetting via `useEffect`.
  - Isolating modal open/closed state inside `InstrumentFormModalController` keeps `OverviewScreen` and `MaturitiesScreen` free of modal `useState` and avoids re-rendering the screen when opening or closing the modal, while `ref.current?.open()` is invoked strictly in event handlers (safe for React Compiler).
  - Mounting `InstrumentFormModalController` at the screen root guarantees clean close/unmount semantics when submitting the first instrument flips `isEmpty` from `true` to `false` in the same render cycle.
  - Per `docs/code-style.md` (minimal API rules), we do not add a redundant `defaultKind` prop to `InstrumentFormModal` since `TERM_DEPOSIT_CREATE_DEFAULTS` is already the default for every create caller.
- **Alternatives considered**:
  - Uncontrolled `SheetModalTrigger` wrapper: rejected because `InstrumentFormModal` requires session-mounted store state for `onRequestClose` discard checks.
  - Navigating to `/portfolio` (like static HTML mockups): rejected because direct creation removes an extra navigation tap and transitions the current screen immediately.

### 2. Shared `ImportBackupButton` Component in `src/components/`

- **Decision**: Create `src/components/import-backup-button.tsx` rendering the secondary `Button` (`variant="secondary"`, `Upload` icon, `t("backup.importButton")`, `className` override support) whose press handler calls `toast.info(...)` with a temporary English placeholder message and a `// todo(app-settings-and-backup)` comment (avoiding a throwaway translation key). Consume it directly in `OverviewOnboardingEmptyState` and `EmptyPortfolioFallback`.
- **Rationale**: Keeps `src/utils/` strictly pure (per `AGENTS.md` layer boundaries, `src/utils/` must not import React/UI/toast), avoids duplicating button markup/styles/toast wiring across Overview and Portfolio, avoids prop-drilling an identical `onImportBackup` callback through `PortfolioScreen -> InstrumentsSection -> EmptyPortfolioFallback`, and gives `app-settings-and-backup` a single replacement point later.
- **Alternatives considered**: Navigating to `/settings` (rejected because Settings is currently a placeholder screen; user requested a temporary toast with a `TODO`), or placing a helper in `src/utils/` (rejected due to purity boundary).

### 3. Synchronous `CalendarDate` Upcoming-Maturities Predicate

- **Decision**: Add pure helper `hasUpcomingTermDeposits(instruments: readonly ProjectionInstrument[], calculationAnchorDate: CalendarDate): boolean` in `src/features/maturities/utils/maturity-predicates.ts`, reusing `isTermDeposit` from `src/features/projection-engine/engine/predicates.ts`: returns `true` iff any instrument is a `term_deposit` with `instrument.maturityDate >= calculationAnchorDate`.
- **Rationale**:
  - Both `instrument.maturityDate` and `calculationAnchorDate` are typed `CalendarDate` (timezone-free ISO `YYYY-MM-DD` strings validated by Zod schemas in `src/store/schema/calendar-date.ts`), so lexicographical `>=` comparison is exact, timezone-free, and consistent with `classifyInstrumentLifecycle` (`instrument.maturityDate < calculationAnchorDate` -> `"matured"`).
  - Matches `rm_maturity_events` semantics (only fixed-term deposits maturing on or after `calculationAnchorDate` produce upcoming maturity events; savings accounts and already-matured deposits do not).
  - Evaluating synchronously from `useInstruments()` and `useCalculationAnchorDate()` avoids loading flicker on empty/savings-only portfolios and reacts immediately to `workingDraft` edits, anchor-date changes, and baseline reverts.
- **Alternatives considered**: Querying `useMaturityEvents()` from the SQLite read model to decide emptiness. Rejected for this slice because it introduces an async loading phase before rendering the empty state.

### 4. Custom 404 Screen and Self-Contained Root `ErrorBoundary`

- **Decision**:
  - Move 404 UI from `src/app/+not-found.tsx` into `src/features/app-shell/components/not-found-screen.tsx` (`NotFoundScreenContent`), keeping `src/app/+not-found.tsx` as a thin route wrapper. Share a single centered `RecoveryHeroLayout` (`src/features/app-shell/components/recovery-hero-layout.tsx`) and full-bleed `RecoveryHeroGlow` (`src/features/app-shell/components/recovery-hero-glow.tsx`) across both 404 and `AppErrorBoundary`, with lower-horizon SVG curves positioned below the action button so controls never overlap the curve marker.
  - Render `<ScreenContainer standalone contentClassName="justify-center" backdrop={<RecoveryHeroGlow tone="copper" />}>` with `RecoveryHeroLayout` (monumental tabular `404`, localized title/description, and `<Link href="/" asChild><Button ...>` with `notFound.backToOverview`).
  - Create `src/features/app-shell/components/error-boundary-screen.tsx` exporting `AppErrorBoundary: FC<ErrorBoundaryProps>` (using Expo Router's `ErrorBoundaryProps`) and re-export `export { AppErrorBoundary as ErrorBoundary } from "@/features/app-shell/components/error-boundary-screen"` from `src/app/_layout.tsx`.
  - `AppErrorBoundary` renders a self-contained dark full-screen `View` (`relative flex-1 justify-center overflow-hidden bg-background`, `role="alert"`) with `<RecoveryHeroGlow tone="negative" />` (downward crash curve) and `RecoveryHeroLayout` (bold `font-figure` `errorBoundary.title`, `errorBoundary.description`, dev-only diagnostic box in `__DEV__`, and a primary `Try again` button calling `void Promise.resolve(retry()).catch(() => {})`).
- **Rationale**:
  - `AppErrorBoundary` intentionally avoids `ScreenContainer`, `useSafeAreaInsets`, and `RootProvider` contexts because a root Expo Router `ErrorBoundary` may render when a provider inside `RootLayout` has failed. `useT()` is safe because `src/i18n/hooks.ts` reads the Zustand settings store directly with no React context provider.
  - Keeping 404 and `ErrorBoundary` in `src/features/app-shell/components/` keeps `src/app/` strictly thin and co-locates all shell recovery tests alongside `app-shell.test.tsx`.

### 5. Mockup-to-Component Mapping, Non-Empty Placeholders, and Responsive Layout

- **Overview (`design/mockups/overview/index.html` -> `src/features/overview/`)**:
  - `OverviewScreen` (`src/features/overview/components/screen.tsx`): `ScreenContainer` with `title={t("nav.overview")}` and `subtitle={isEmpty ? t("overview.header.emptySubtitle") : undefined}`. When `isEmpty`, renders `OverviewOnboardingEmptyState`; otherwise renders `<Text className="text-sm text-muted-foreground">{t("shell.placeholders.overview")}</Text>` with a `// todo(projection-dashboard)` marker so step 16 replaces only the non-empty branch.
  - `OverviewOnboardingEmptyState` (`src/features/overview/components/onboarding-empty-state.tsx`): Full-width hero band aligned with Portfolio's summary typography and structure (`Sparkles` emblem icon in `text-ring`, large `font-figure` heading, description, and responsive `flex-col sm:flex-row` action buttons: primary `Add first instrument` with `Plus` icon + `<ImportBackupButton />`), followed by a `border-t border-glass-border` 3-column capability strip (`flex-col lg:flex-row` with vertical `border-glass-border` dividers on desktop and horizontal dividers on mobile; private `OnboardingHighlightItem` mapped from a typed `readonly` descriptor array of `{ id, icon, titleKey, descriptionKey }`: `Percent` for Tax & Real Inflation, `CalendarClock` for Maturity Drop-Off Alerts, `Receipt` for Expense Coverage). Highlights copy stays static and locale-aware without hardcoding scenario-specific mockup percentages (`6.8%`, `12.5%`) that would mislead users whose settings differ.
- **Portfolio (`design/mockups/portfolio/index.html` -> `src/features/portfolio/components/empty-states.tsx`)**:
  - `EmptyPortfolioFallback` keeps `EmptyState` (`max-w-xl`, `Wallet` icon in `text-ring`, existing title/description) and places `<ImportBackupButton />` beside the existing primary `Add first instrument` button inside `EmptyStateActions` (`flex-col sm:flex-row` responsive stacking on narrow phones).
  - Existing `SummarySection` (zeroed summary), `NoMatchesFallback` (`Clear filters`), and `CashFlowsSection` (`CashFlowsEmptyFallback` and orphaned-rules preservation) remain unchanged.
- **Maturities (`design/mockups/maturities/index.html` -> `src/features/maturities/`)**:
  - `MaturitiesScreen` (`src/features/maturities/components/screen.tsx`): `ScreenContainer` with `title={t("nav.maturities")}` and `subtitle={isEmpty ? t("maturities.header.emptySubtitle") : undefined}`. When `isEmpty`, renders `MaturitiesEmptyState`; otherwise renders `<Text className="text-sm text-muted-foreground">{t("shell.placeholders.maturities")}</Text>` with a `// todo(maturity-planning-ui)` marker so step 17 replaces only the non-empty branch.
  - `MaturitiesEmptyState` (`src/features/maturities/components/empty-state.tsx`): Centered `max-w-xl` `EmptyState` card with `CalendarClock` icon (`text-ring`), title, description, and primary `Add term deposit` button (`Plus` icon).
- **Working Draft Bar Continuity**:
  - `ScreenContainer` already renders `WorkingDraftBar` automatically when `isDirty` is `true`, so deleting all instruments from a saved baseline still keeps `Save baseline` / `Revert` accessible above every empty state.

### 6. Localization Key Structure

Add keys to `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts` (parity enforced by `src/i18n/i18n.test.ts`):

- `backup`: `{ importButton }`
- `errorBoundary`: `{ title, description, retry }`
- `overview`: `{ header: { emptySubtitle }, empty: { title, description, addFirstInstrument, highlights: { taxAndInflationTitle, taxAndInflationDescription, maturityAlertsTitle, maturityAlertsDescription, expenseCoverageTitle, expenseCoverageDescription } } }`
- `maturities`: `{ header: { emptySubtitle }, empty: { title, description, addTermDeposit } }`

## Risks / Trade-offs

- [Temporary `Import JSON backup` toast before step 22] -> Emits a temporary English placeholder toast marked with `// todo(app-settings-and-backup)` in `src/components/import-backup-button.tsx` (without adding a throwaway i18n key), isolated to one component so `app-settings-and-backup` swaps it cleanly without touching Overview or Portfolio.
- [Creating a savings account from Maturities empty state] -> Because `InstrumentFormModal` allows switching instrument kind from `Term Deposit` to `Savings`, submitting a savings account saves it cleanly to `workingDraft` while Maturities continues showing the no-upcoming-maturities empty state (covered by spec scenario and test).
- [Root `ErrorBoundary` rendering outside `RootProvider`] -> Keeping `AppErrorBoundary` independent of `ScreenContainer`, `SafeAreaProvider`, and React contexts ensures it never secondary-crashes during provider failures.
- [Non-empty Overview and Maturities remain placeholders until steps 16 and 17] -> Keeping both branches explicit with `shell.placeholders.*` and `TODO` markers lets `projection-dashboard` and `maturity-planning-ui` replace only the non-empty branch without touching empty states or routes.
