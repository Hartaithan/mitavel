# Design: Full-App Design Refinement & Complete Screen Mockups

## Context

Mitavel already has finalized dark-only tokens (`design/tokens.css`), an initial design specification (`design/DESIGN.md`), a working four-tab navigation shell (`src/features/app-shell/`), the pure simulation engine (`src/features/projection-engine/`), and the Zustand portfolio/settings stores (`src/store/`). However, only `design/mockups/overview/index.html` exists today.

To validate the entire application UX before writing Phase 3 UI screens, this change delivers cohesive, zero-server interactive mockups for all four destinations (`overview`, `portfolio`, `maturities`, `settings`) with cross-screen navigation, embeds the four projection clarity refinements into Overview and the engine contract, and synchronizes `design/DESIGN.md` and `docs/product.md`.

## Goals / Non-Goals

**Goals:**

- Provide an end-to-end clickable zero-server prototype across all four primary screens that fills 100% of the browser viewport and adapts natively to real window / DevTools widths (mobile `390px` through desktop-web `1280px+`) using `design/tokens.css` and `design/mockups/shared/kit.js`.
- Keep visual focus strictly on the app screen itself by removing artificial device frames, device-switcher buttons, and top preview headers, floating only minimal preview-state toggles (`Working Draft`, `Empty State`) in a compact collapsible overlay.
- Prove visual hierarchy, form/sheet ergonomics, empty states, working-draft dirty bar behavior, and financial readability across every MVP screen.
- Resolve the four projection clarity gaps (invested vs earned, 3-state official/personal inflation, accrued vs paid monthly income, effective nominal/after-tax/real yield) in both the Overview mockup and the pure TypeScript engine.

**Non-Goals:**

- Implementing React Native screens or Zustand projection hooks (Phase 3 roadmap slices).
- Implementing Phase 4 tax/inflation/expenses simulation pipelines.
- Adding a light theme or language switcher inside HTML mockups (English canonical scenario only; `ru` expansion tolerance remains enforced in `design/DESIGN.md`).

## Decisions

### 1. Full-Viewport Shared Mockup Shell (`design/mockups/shared/`)

- Split the shared zero-server (`file://`-compatible) `MitavelKit` bundle across focused modules merging onto `window.MitavelKit`: `icons.js` (SVG icons), `format.js` (currency/percent formatters + Fisher `computeEffectiveYield`), `scenario-horizons.js` (`1Y`/`18M`/`3Y`/`5Y` series), `scenario.js` (`CANONICAL_SCENARIO`), and `kit.js` (full-viewport responsive shell, navigation, floating preview overlay, working-draft bar, modal/sheet & toast helpers).
- Rework `MitavelKit` so every screen mockup (`overview`, `portfolio`, `maturities`, `settings`) fills the full browser viewport (`min-h-screen w-full`) with zero device-frame wrappers and zero top preview header bar:
  - **Native responsive layout**: mobile vs desktop-web layout switches purely via CSS media queries (`lg:` / `1024px` desktop threshold matching `src/constants/breakpoints.ts`), so reviewers test any width naturally via browser resizing or DevTools.
  - **Floating preview overlay**: only minimal preview-state toggles (`Working Draft` dirty toggle, `Empty State` toggle) sit in a tiny fixed collapsible corner pill (`fixed bottom-20 right-4 lg:bottom-5 lg:right-5 z-50`) overlaid on top of the screen without taking layout space or cluttering the header.
  - **Real cross-screen navigation**: relative links (`../overview/index.html`, `../portfolio/index.html`, `../maturities/index.html`, `../settings/index.html`) in both the floating mobile bottom nav (`lg:hidden`) and the fixed `228px` desktop sidebar (`hidden lg:flex`), highlighting the active destination.
  - **Shared `CANONICAL_SCENARIO`** extended with:
    - Official (`6.8%`) and personal/real (`12.5%`) inflation rates.
    - Explicit `openingCapital`, `netContributions`, `investedCapital`, and `earnedInterest` figures across horizons.
    - Separate `monthlyAccrued` and `monthlyPaid` series (illustrating `at_maturity` / month-boundary payout timing).
    - Canonical cash-flow rules (recurring monthly contribution + one-off top-up/withdrawal), maturity transition records (with before/after rollover delta), and settings defaults (tax presets, inflation rates, expenses target, FX rate).
  - **Shared modal/sheet container helper** so interactive forms (Add/Edit Instrument, Force Balance Override, Add/Edit Cash Flow, Plan Rollover, Backup Import) share consistent surface, border, and keyboard/close behavior.

### 2. Per-Screen Mockup Architecture (`design/mockups/<area>/index.html`)

All four screens follow `design/DESIGN.md` ("Nocturnal Cobalt") and map cleanly to React Native Reusables / Uniwind + Zustand selectors when Phase 3 begins:

- **`design/mockups/overview/index.html`** _(updated in place)_:
  - Hero KPI card: current portfolio total, current monthly passive income (anchored to `calculationAnchorDate`, independent of horizon), and adaptive effective yield readout:
    - Desktop: full chain (`11.85% nominal -> 10.55% after-tax -> +3.51% real`, or `-1.73% real` with explicit sign and semantic color).
    - Mobile (`390px`): prominent active effective rate + compact nominal reference (`from 11.85%`), with tap-to-open yield breakdown popover showing both the modifier chain and per-currency weighted rates (`RUB: 12.6% · USD: 4.5%`) when multiple currencies exist.
  - Urgent action banner (shown above the fold when `idleCapital > 0` or an unrolled deposit matures within `<= 30` days): concise warning linking directly to `Maturities`.
  - Projection modifiers panel (single card directly below Hero, zero duplication): tactile `After-Tax` toggle switch with live monthly drag delta + 3-state `Inflation` segmented control (`Off` / `Official 6.8%` / `Personal 12.5%`) with live real-capital delta. Monthly `Expenses` target stays anchored in its dedicated `Expense Coverage` card (with `Edit` link to `Settings`) and exposes an inline `Target 55k` reference-line toggle directly on the `Monthly` projection chart where it has a visible effect.
  - Horizon synchronization: the horizon selector (`1Y` / `18M` / `3Y` / `5Y`) lives in the `Projection` card and synchronizes `Projection`, `Invested vs Earned` summary, `Monthly Income` bars (`Start / Peak / End`), and `Upcoming Maturities` preview, while the Hero card and current `Expense Coverage` stay anchored to "now".
  - Projection card: separates `Invested capital` (`Opening + Net contributions`) from `Earned interest`, and when switched to `Monthly` shows an explicit `Accrued` / `Paid` toggle pill with distinct curves/bars.
  - Clicking a specific deposit in `Upcoming Maturities` deep-links to `../maturities/index.html?focus=<id>` to highlight that event and allow opening its `Plan Rollover` sheet in one click.
  - First-run Empty State / Onboarding preview (`Load sample portfolio` + `Add first instrument`).

- **`design/mockups/portfolio/index.html`** _(new)_:
  - Summary header strip (active capital, idle capital, weighted nominal yield with per-currency breakdown, instrument & rule counts).
  - Single-row horizontally scrollable filter pills (`All` / `Deposits` / `Savings` / `Planned`) + search input + primary `+ Add Instrument` action.
  - Instrument cards showing kind, rate, balance + `balanceAnchorDate`, maturity or perpetual badge, capability badges (`Replenishable`, `Partial withdrawal`), interest routing (`-> Bank E Savings` / `Capitalize` / `Withdraw`), quick actions (`Override`, `Edit`), and item-level `Working Draft` highlight (subtle warning border + `Edited` / `New` badge when draft mode is active).
  - **Cash Flows** section listing recurring contributions and one-off adjustments (cadence, target instrument, amount, date range, capability status, draft badge) with `+ Add Cash Flow`.
  - Interactive modals/sheets:
    - **Add / Edit Instrument** structured in two layers for `390px` ergonomics: **Primary fields** (kind, name, currency, balance, anchor date picker preview, annual rate, start/maturity dates) always visible, plus a collapsible **Payouts & Rules** section (payout schedule, accrual basis, interest routing, maturity action, capability switches) showing a compact smart-defaults summary when collapsed.
    - **Force Balance Override** showing explicit reconciliation delta: `Calculated balance on anchor date -> Actual balance -> Difference (+/-)` alongside the balance input and anchor date picker preview.
    - **Add / Edit Cash Flow Rule** (direction, cadence, amount, target replenishable instrument, start/end dates).
  - Empty state and Working Draft bar states.

- **`design/mockups/maturities/index.html`** _(new)_:
  - Impact summary strip: upcoming maturities count, total principal maturing in horizon, and projected monthly/annual passive income at risk if left idle.
  - Interactive **Before / After Rollover Comparison** card (e.g. Bank C `1,000,000 RUB` at `13.2%` -> comparing `Leave idle: -11,000 RUB/mo` vs `Planned Rollover at 10.5%: -2,250 RUB/mo`, highlighting `+8,750 RUB/mo` preserved).
  - Chronological maturity timeline grouped by month/quarter with status badges (`Planned rollover`, `Transfer to savings`, `Action needed - leaves idle`), item-level `Draft` badge when modified in Working Draft, `?focus=<id>` highlight support from Overview deep-links, principal, rate, maturity date, monthly/annual income delta, and `Plan rollover` / `Edit action` trigger.
  - Interactive **Plan Rollover / Maturity Action** sheet (`Rollover into planned successor` with new rate/term/opening addition, `Transfer principal` to replenishable account, or `Withdraw / leave idle`).
  - Empty state (when portfolio has no fixed-term deposits).

- **`design/mockups/settings/index.html`** _(new)_:
  - **General**: Language (`English` / `Russian`), Display Currency (`RUB` / `USD`), Manual FX Rate editor (`1 USD = 90 RUB`).
  - **Calculation Modes**:
    - **Tax Engine**: Country preset selector (`Central-bank exemption + progressive`, `Flat withholding`, `Tax-free`), custom rate/exemption/bracket summary, and payment timing (`Withheld on payout` vs `Annual calendar-year lump sum`).
    - **Inflation**: Editable **Official Inflation** (`6.8%`) and **Personal / Real Inflation** (`12.5%`) annual rates with explanation of how they map to Overview's 3-state selector.
    - **Monthly Expenses**: Editable target monthly amount (`55,000 RUB`), inflation-indexing toggle, and spend-from-yield drawdown toggle.
  - **Data & Backup**: Export JSON backup, Import JSON backup (with validation preview), Load Sample Portfolio, and Reset Portfolio (destructive confirmation).

### 3. Compact-Viewport Overflow & `ru` Expansion Rules (`390px`)

- **Filter and horizon pill bars** (`Portfolio` type filters, `Overview` horizon pills): single-row horizontal scroll with subtle right-edge fade when overflowing (never awkward 2-line wrapping), accommodating longer Russian labels (`Все / Вклады / Накопительные / Планируемые`).
- **Overview Projection Modifiers panel** (`After-Tax` switch + 3-state `Inflation` segmented control): full-width single container stacked cleanly in 2 rows so labels and signed deltas never clip at `390px` (even with longer `ru` strings) and affordances are unmistakably interactive.
- **Hero effective yield line**: adapts between full chain on desktop and active-rate + compact nominal reference with tap-to-expand breakdown popover on mobile (`390px`).

### 4. Pure Engine Clarity Contract (`src/features/projection-engine/`)

- **`weightedAverageRate` on `PortfolioSnapshotMetrics`**:
  - Per currency: `balanceSum > 0 ? sum(balance * annualRate) / balanceSum : 0` across `active` instruments.
  - In `displayCurrency`: weighted by each currency's converted active balance (`0` when total converted active balance is `0`).
- **`principal` on `ProjectionTotalsMetrics`**:
  - `{ openingCapital, netContributions, investedCapital }` per currency and in `displayCurrency`, where `netContributions = contributions - withdrawals` and `investedCapital = openingCapital + netContributions` (rounded to minor units), cleanly separated from `interest.accrued` / `interest.paid`.
- **`computeEffectiveYield` (`src/features/projection-engine/utils/effective-yield.ts`)**:
  - Pure function taking `{ nominalAnnualRate, afterTaxEnabled, taxDragRatio, inflationBasis, officialInflationRate, personalInflationRate }`.
  - Validates finite non-negative rates and `taxDragRatio` in `[0, 1]` (throws `RangeError` otherwise).
  - When `afterTaxEnabled` is `false`, `afterTaxAnnualRate === nominalAnnualRate` and `realAnnualRate` deflates `nominalAnnualRate` directly.
  - Uses exact Fisher equation `(1 + afterTaxAnnualRate) / (1 + activeInflationRate) - 1` when `activeInflationRate > 0`, and `afterTaxAnnualRate` when `inflationBasis === "off"`.

## Verification

- Visual review of all four HTML mockups (`overview`, `portfolio`, `maturities`, `settings`) on both Mobile and Desktop Web viewports, including interactive sheets, draft bar, and empty states.
- `npm run check` (ESLint + strict TypeScript).
- `npm test` (Vitest unit and integration suites, including `effective-yield.test.ts`, `portfolio-aggregation.test.ts`, `tests/rollovers-and-cashflows-engine.test.ts`, and `tests/theme-tokens.test.ts`).
