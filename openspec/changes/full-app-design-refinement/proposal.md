# Proposal: Full-App Design Refinement & Complete Screen Mockups

## Why

Before starting Phase 3 UI implementation (`portfolio-instruments-ui`, `cash-flows-ui`, `draft-controls-ui`, `onboarding-and-sample-portfolio`, `projection-dashboard`, `maturity-planning-ui`) and Phase 4 calculation modes, only the Overview screen has a visual mockup (`design/mockups/overview/index.html`). Without cohesive mockups for all four primary screens (`Overview`, `Portfolio`, `Maturities`, `Settings`) and their key interactive flows (CRUD forms, force balance override, cash flows, rollover planning, mode configuration, empty states, and draft-dirty bar), it is impossible to verify that the overall information architecture, navigation flow, and visual hierarchy work together as a complete product.

In addition, reviewing the existing Overview mockup and simulation engine against the core product promise ("see how much you will actually earn after taxes, official inflation, personal/real inflation, and cash flows") surfaced four clarity gaps that must be resolved in both the design and the engine contract before building screens:

1. **Invested capital vs earned interest**: Separate user-invested principal (`openingCapital + netContributions`) from earned interest (`interest.accrued` / `interest.paid`) instead of mixing personal contributions into a single "Net gain" figure.
2. **3-state Inflation control (`Off` / `Official` / `Personal`)**: Replace the binary `Inflation` toggle on Overview with a direct 3-state selector so official vs personal/real purchasing power can be compared in one click.
3. **`Accrued` vs `Paid` monthly income clarity**: Expose an explicit `Accrued` / `Paid` toggle on the `Monthly` income chart so `at_maturity` and `first_day_of_month` payout timing is never ambiguous.
4. **Effective portfolio yield readout**: Compute active-balance-weighted nominal yield (`weightedAverageRate`) and exact Fisher effective yield (`nominal -> after-tax -> real net %`, explicitly signed when negative) so users immediately see whether their portfolio beats tax and inflation.

## What Changes

- **Complete Interactive Multi-Screen Mockups (`design/mockups/`)**:
  - Rework `design/mockups/shared/kit.js` into a full-viewport, chrome-free mockup shell: the app screen occupies 100% of the browser viewport, responsive mobile/desktop-web layouts adapt natively to real window width (via browser resizing or DevTools, with no artificial device-frame wrapper or device switcher), navigation cross-links all four destinations (`overview`, `portfolio`, `maturities`, `settings`), and minimal preview controls (`Working Draft`, `Empty State`) float in a compact unobtrusive overlay rather than a top preview header. Enrich anonymized canonical scenario data (cash flows, maturities, official/personal inflation, accrued/paid series, tax/expense presets).
  - Refine `design/mockups/overview/index.html` in place with all four projection clarity improvements plus first-run empty state / onboarding preview.
  - Add `design/mockups/portfolio/index.html` covering instrument list and filters (`All` / `Deposits` / `Savings` / `Planned`), capability and routing metadata, Cash Flow rules section, interactive Add/Edit Instrument sheet, Force Balance Override sheet (with calendar picker preview), Add/Edit Cash Flow sheet, and empty/draft states.
  - Add `design/mockups/maturities/index.html` covering the chronological maturity timeline, income drop-off visibility (`-RUB/mo` and `-RUB/yr` when left idle), interactive before/after rollover delta comparison, Plan Rollover / Edit Maturity Action sheet, and empty/draft states.
  - Add `design/mockups/settings/index.html` covering Language (`en`/`ru`), Display Currency & Manual FX editor, Calculation Modes configuration (Tax presets/brackets/timing, Official & Personal inflation rates, Monthly Expenses target/indexing/drawdown), and Portfolio Data backup/import/sample/reset flows.
- **Design System & Product Documentation (`design/`, `docs/`)**:
  - Update `design/DESIGN.md` (and `design/tokens.css` + `src/global.css` only if mockup review introduces any new semantic token) to document all four screens, form/sheet patterns, empty states, and clarity conventions.
  - Synchronize `docs/product.md` with the finalized clarity and screen UX decisions.
- **Pure Engine Clarity Contract (`src/features/projection-engine/`)**:
  - Add `weightedAverageRate` to `PortfolioSnapshotMetrics` and `principal` (`openingCapital`, `netContributions`, `investedCapital`) to `ProjectionTotalsMetrics` in both `byCurrency` and `inDisplayCurrency`.
  - Add a pure `computeEffectiveYield` helper (`src/features/projection-engine/utils/effective-yield.ts`) using the exact Fisher equation for `off` / `official` / `personal` inflation and tax drag.

## Capabilities

### Modified Capabilities

- `design-system`: Expand zero-server mockup validation from Overview-only to all four primary screens (`overview`, `portfolio`, `maturities`, `settings`) with cross-screen navigation, interactive key flows, empty/draft states, and the four projection clarity refinements.
- `rollovers-and-cashflows-engine`: Extend multi-currency aggregation outputs with `weightedAverageRate` on snapshots, `principal` invested-vs-earned decomposition on totals, and a pure `computeEffectiveYield` helper for active tax and official/personal inflation modifiers.

## Out of Scope

- Implementing Phase 3 React Native screens (`src/app/(tabs)/*.tsx`, `src/features/*` UI components) - those remain in their dedicated Phase 3 roadmap changes, now backed by reviewed mockups for every screen.
- Implementing Phase 4 tax-bracket execution, inflation-deflated simulation pipelines, and expense drawdown execution (`tax-mode`, `inflation-mode`, `expenses-overlay-mode`).
- Extended analytics backlog items captured separately in `docs/analytics-ideas.md` (earnings waterfall card, idle opportunity-cost callout, tax-exemption progress bar, average monthly income KPI, compounding bonus, instrument income-share breakdown).

## Impact

- **Mockups & Design Docs**: `design/mockups/shared/kit.js`, `design/mockups/overview/index.html`, `design/mockups/portfolio/index.html`, `design/mockups/maturities/index.html`, `design/mockups/settings/index.html`, `design/DESIGN.md`, `docs/product.md`.
- **Engine & Tests**: `src/features/projection-engine/models/portfolio-projection.ts`, `src/features/projection-engine/utils/portfolio-snapshot-metrics.ts`, `src/features/projection-engine/utils/portfolio-totals.ts`, `src/features/projection-engine/utils/portfolio-aggregation.ts`, `src/features/projection-engine/utils/effective-yield.ts`, and their unit/integration tests.
