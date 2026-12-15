# Delta for design-system

## MODIFIED Requirements

### Requirement: Overview Screen Mockup Validation

The change SHALL provide a zero-server, full-viewport overview mockup (`design/mockups/overview/index.html`) using `design/mockups/shared/` and `design/tokens.css` that adapts natively to mobile and desktop-web browser widths. It SHALL separate invested capital from earned interest, offer a 3-state `Off` / `Official` / `Personal` inflation selector, toggle `Accrued` vs `Paid` monthly income, display effective nominal/after-tax/real yield rates, and support an empty-state preview.

#### Scenario: Reviewing mobile and desktop overview mockups

- **WHEN** a reviewer opens `design/mockups/overview/index.html` directly without a dev server and resizes the browser window or DevTools viewport between mobile and desktop-web widths
- **THEN** the mockup fills the full viewport without artificial device-frame chrome or top preview toolbars, displaying the anonymized canonical portfolio (hero KPI summary with adaptive effective yield and multi-currency rate breakdown, urgent idle/maturity alert when applicable, composable mode controls including 3-state `Off` / `Official` / `Personal` inflation switching, projection chart separating invested capital from earned interest with `Accrued` / `Paid` monthly toggle and horizon sync, expense-coverage visualization, clickable upcoming maturities, instrument summary, and floating overlay preview toggles for working-draft and empty states) without language toggle controls

#### Scenario: Refining design system after visual review

- **WHEN** visual review across `design/mockups/` identifies palette, hierarchy, or UX/data adjustments
- **THEN** `design/DESIGN.md`, `design/tokens.css` (plus `src/global.css` if tokens change), the affected `design/mockups/<area>/index.html` files (overwritten in place without versioned copies), and `docs/product.md` are synchronized before Phase 3 UI implementation begins

## ADDED Requirements

### Requirement: Multi-Screen Interactive Mockup Coverage

The repository SHALL provide zero-server, full-viewport HTML mockups for all four primary destinations (`overview`, `portfolio`, `maturities`, `settings`) under `design/mockups/<area>/index.html` sharing `design/mockups/shared/kit.js` and `design/tokens.css`, adapting natively to browser window width with cross-screen navigation and a compact floating overlay for working-draft and empty-state previews.

#### Scenario: Navigating across all four screens on mobile and desktop-web

- **WHEN** a reviewer opens any screen mockup and navigates between `Overview`, `Portfolio`, `Maturities`, and `Settings` at mobile or desktop-web browser widths
- **THEN** each destination fills the viewport cleanly with consistent dark-only tokens, native responsive bottom-nav/sidebar chrome highlighting the active screen, and unobtrusive floating overlay toggles for working-draft and empty-state previews

#### Scenario: Reviewing Portfolio, Maturities, and Settings interactive flows

- **WHEN** a reviewer inspects `design/mockups/portfolio/index.html`, `design/mockups/maturities/index.html`, and `design/mockups/settings/index.html`
- **THEN** `Portfolio` demonstrates instrument filters, cash-flow rules, Add/Edit Instrument, and Force Balance Override sheets; `Maturities` demonstrates chronological maturity drop-offs, before/after rollover delta comparison, and Plan Rollover sheets; and `Settings` demonstrates language, currency/FX, tax/inflation/expenses mode configuration, and JSON backup/import/sample/reset flows
