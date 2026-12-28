# design-system Specification

## Purpose

Defines the authoritative dark-only design system specification, single-source CSS tokens, zero-server overview screen mockup validation workflow, Uniwind runtime token consumption, cross-platform `Inter` font loading, vector icon readiness, and financial readability invariants for Mitavel across iOS, Android, and Web.

## Requirements

### Requirement: Authoritative Design System Documentation

The repository SHALL maintain `design/DESIGN.md` as the single design source of truth covering dark-only semantic surface and accent roles, typography and tabular numeral rules, `en`/`ru` and `RUB`/`USD` numeric formatting conventions, vector charting specifications, iconography standards, draft/empty/error states, and mobile/desktop-web responsive layout rules using anonymized examples.

#### Scenario: Consulting the design specification for UI work

- **WHEN** a contributor authors overview mockups or builds application shell and feature screens
- **THEN** `design/DESIGN.md` provides complete, unambiguous rules for surfaces, semantic states, typography, numeric formatting, charts, icons, and responsive breakpoints without relying on personal portfolio figures or unapproved light-mode tokens

### Requirement: Overview Screen Mockup Validation

The change SHALL provide a zero-server, full-viewport overview mockup (`design/mockups/overview/index.html`) using `design/mockups/shared/` and `design/tokens.css` that adapts natively to mobile and desktop-web browser widths. It SHALL separate invested capital from earned interest, offer a 3-state `Off` / `Official` / `Personal` inflation selector, toggle `Accrued` vs `Paid` monthly income, display effective nominal/after-tax/real yield rates, and support an empty-state preview.

#### Scenario: Reviewing mobile and desktop overview mockups

- **WHEN** a reviewer opens `design/mockups/overview/index.html` directly without a dev server and resizes the browser window or DevTools viewport between mobile and desktop-web widths
- **THEN** the mockup fills the full viewport without artificial device-frame chrome or top preview toolbars, displaying the anonymized canonical portfolio (hero KPI summary with adaptive effective yield and multi-currency rate breakdown, urgent idle/maturity alert when applicable, composable mode controls including 3-state `Off` / `Official` / `Personal` inflation switching, projection chart separating invested capital from earned interest with `Accrued` / `Paid` monthly toggle and horizon sync, expense-coverage visualization, clickable upcoming maturities, instrument summary, and floating overlay preview toggles for working-draft and empty states) without language toggle controls

#### Scenario: Refining design system after visual review

- **WHEN** visual review across `design/mockups/` identifies palette, hierarchy, or UX/data adjustments
- **THEN** `design/DESIGN.md`, `design/tokens.css` (plus `src/global.css` if tokens change), the affected `design/mockups/<area>/index.html` files (overwritten in place without versioned copies), and `docs/product.md` are synchronized before Phase 3 UI implementation begins

### Requirement: Single-Source Dark-Only CSS Tokens

`design/tokens.css` SHALL serve as the single source of truth for all dark-only semantic color tokens with zero light-theme branches; `src/global.css` SHALL import it into a static theme definition for Uniwind, and runtime consumers (`src/ui/calendar.tsx` and the root navigation theme) SHALL read token values via Uniwind CSS variable hooks instead of hardcoded literals or duplicate TypeScript color maps.

#### Scenario: Verifying single-source token parity and dark-only invariants

- **WHEN** automated unit tests inspect `design/tokens.css` and `src/global.css`
- **THEN** every semantic token referenced by `src/global.css` is defined in `design/tokens.css` as a dark-only value with no light-theme overrides

#### Scenario: Rendering runtime CSS variable consumers

- **WHEN** `Calendar` in `src/ui/calendar.tsx` or `ThemeProvider` in `src/app/_layout.tsx` renders
- **THEN** navigation arrow tinting and root navigation chrome resolve their colors from `src/global.css` via Uniwind CSS variable hooks rather than inline color literals or a duplicate TypeScript theme file

### Requirement: Cross-Platform Inter Font Loading and Non-Blocking Startup

The application SHALL bundle and load the four required `Inter` font weights (Regular, Medium, SemiBold, Bold) and `Space Grotesk` Bold locally, keep the splash screen visible until font loading settles, and hide the splash screen cleanly on both load completion and font-loading error without blocking application rendering.

#### Scenario: Successful font loading on startup

- **WHEN** the application initializes on iOS, Android, or Web and all five bundled faces finish loading without a network connection
- **THEN** the splash screen hides and the root layout renders the application using Inter for interface text and Space Grotesk Bold for prominent financial figures and numeric entry

#### Scenario: Font loading failure on startup

- **WHEN** any required font fails to load during application startup
- **THEN** the splash screen still hides and the application renders with available local or system fonts and all destinations accessible

#### Scenario: Mixed script financial values

- **WHEN** a user reads or edits a large signed decimal amount in either supported locale with increased text size or a missing glyph in the figure font
- **THEN** the complete amount, decimal separator, sign and currency remain legible and the user can reach every digit in the input without losing its value

### Requirement: Cross-Platform Vector Icon Library Readiness

The application SHALL include `lucide-react-native` backed by the existing `react-native-svg` runtime so UI components can render consistent outline icons across iOS, Android, and client-side SPA Web while passing static checks and web export.

#### Scenario: Static checks and web export with vector icons

- **WHEN** `npm run check` and `npx expo export --platform web` run after `lucide-react-native` is installed
- **THEN** ESLint, strict TypeScript type checking, and client-side SPA web bundling succeed with zero errors

### Requirement: Financial Readability, Localization, and Accessibility Invariants

The design system SHALL enforce tabular numeral alignment for all financial figures and chart axes, non-color-only status indicators (explicit sign, text, or icon alongside color) for deltas, shortfalls, and unsaved working-draft state, WCAG AA text contrast for interactive and data surfaces, and layout tolerance for Russian (`ru`) string expansion across mobile and desktop-web viewports.

#### Scenario: Displaying financial deltas and draft state

- **WHEN** the interface presents a positive yield delta, negative expense/tax impact, or an unsaved working-draft state
- **THEN** the indicator pairs semantic color with an explicit sign, label, or icon rather than relying on color alone

#### Scenario: Switching locale between English and Russian

- **WHEN** interface labels and formatted currency figures switch between `en` and `ru` across mobile or desktop-web layouts
- **THEN** numeric columns remain tabularly aligned and containers accommodate longer `ru` strings without clipping or overlapping controls

### Requirement: Roadmap Scope Synchronization

`docs/roadmap.md` SHALL reflect the merged Phase 1 sequence where `design-system` covers authoring `design/tokens.css`, `design/DESIGN.md`, and reusable overview mockups (`design/mockups/shared/` + `design/mockups/overview/index.html`) and wiring finalized dark-only CSS tokens, `Inter` fonts, and `lucide-react-native`, followed by `i18n-and-currency` and `app-shell`.

#### Scenario: Reviewing Phase 1 delivery sequence

- **WHEN** a contributor reads Phase 1 in `docs/roadmap.md`
- **THEN** item 3 (`design-system`), item 4 (`i18n-and-currency`), and item 5 (`app-shell`) consistently describe design/mockup validation and token wiring versus localization and navigation shell composition without conflicting ownership

### Requirement: Multi-Screen Interactive Mockup Coverage

The repository SHALL provide zero-server, full-viewport HTML mockups for all four primary destinations (`overview`, `portfolio`, `maturities`, `settings`) under `design/mockups/<area>/index.html` sharing `design/mockups/shared/kit.js` and `design/tokens.css`, adapting natively to browser window width with cross-screen navigation and a compact floating overlay for working-draft and empty-state previews.

#### Scenario: Navigating across all four screens on mobile and desktop-web

- **WHEN** a reviewer opens any screen mockup and navigates between `Overview`, `Portfolio`, `Maturities`, and `Settings` at mobile or desktop-web browser widths
- **THEN** each destination fills the viewport cleanly with consistent dark-only tokens, native responsive bottom-nav/sidebar chrome highlighting the active screen, and unobtrusive floating overlay toggles for working-draft and empty-state previews

#### Scenario: Reviewing Portfolio, Maturities, and Settings interactive flows

- **WHEN** a reviewer inspects `design/mockups/portfolio/index.html`, `design/mockups/maturities/index.html`, and `design/mockups/settings/index.html`
- **THEN** `Portfolio` demonstrates instrument filters, cash-flow rules, Add/Edit Instrument, and Force Balance Override sheets; `Maturities` demonstrates chronological maturity drop-offs, before/after rollover delta comparison, and Plan Rollover sheets; and `Settings` demonstrates language, currency/FX, tax/inflation/expenses mode configuration, and JSON backup/import/reset flows
