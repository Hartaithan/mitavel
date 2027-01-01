# Mitavel - Roadmap & Scope

> [!NOTE]
> This document defines the incremental OpenSpec delivery sequence, post-MVP backlog, and MVP scope boundaries. See [product.md](./product.md) for domain behavior and [architecture.md](./architecture.md) for technical decisions.

## 1. MVP - OpenSpec Delivery Plan

### Phase 1 - Foundation & Design Direction

1. `setup-ui-stack` - Configure Uniwind, React Native Reusables, dark-only theme (`userInterfaceStyle: "dark"`), client-side web output (`single`), `react-native-svg` + `d3-shape`/`d3-scale`, and `react-native-ui-datepicker` (verified on Native and Web).
2. `setup-testing` - Configure unit test runner, `tests/` scaffold, and test scripts.
3. `design-system` - Author `design/tokens.css` (single-source CSS tokens), `design/DESIGN.md`, and reusable zero-server overview mockups (`design/mockups/shared/` + `design/mockups/overview/index.html` using Tailwind CDN and `design/tokens.css`), refine `design/DESIGN.md` and sync any discovered UX or data requirements into `docs/product.md`, and wire the single-source CSS tokens into `src/global.css`, `Inter` fonts, and `lucide-react-native` icons.
4. `i18n-and-currency` - Localization infrastructure and dictionaries (`en` default, `ru`, pluralization and `Intl` formatting) plus extensible currency registry (`RUB`, `USD`) and editable manual FX rates.
5. `app-shell` - Responsive mobile and desktop web navigation shell built on top of the finalized `design-system` tokens, fonts, and icons.

### Phase 2 - Core Simulation Engine & Persistence

6. `core-accrual-engine` - Calendar-day accrual (`actual/365` / `actual/366` over `YYYY-MM-DD`), payout schedules, daily vs minimum monthly balance accrual, intraday event ordering, and cross-instrument interest routing with validation/fallbacks.
7. `rollovers-and-cashflows-engine` - Maturity actions (rollovers, transfers, withdrawals), recurring/one-off cash flows, multi-currency aggregation, canonical scenario verification, and live-recalculation performance benchmarks.
8. `portfolio-store-and-draft-state` - Zustand store, Zod versioned schema and migrations aligned with engine types, unified synchronous storage adapter (`expo-sqlite/kv-store` sync on native, `window.localStorage` on web), and persisted Working Draft vs Saved Baseline state (dirty state, save baseline, revert).
9. `full-app-design-refinement` - Zero-server full-viewport interactive mockups for all four screens (`overview`, `portfolio`, `maturities`, `settings`), synchronized `design/DESIGN.md` and `docs/product.md`, and engine clarity outputs (`weightedAverageRate`, `principal` vs earned interest separation, and Fisher `computeEffectiveYield`).

### Phase 3 - Core Portfolio & Projection UI

10. `ui-primitives` - Install shared `@rn-primitives/*`-backed React Native Reusables components (`card`, `badge`, `switch`, `label`, `separator`, `collapsible`, `dialog`, `alert-dialog`, `select`, `toggle-group`, `progress`, `radio-group`, `textarea`) into `src/ui/` and add compound Mitavel design-system wrappers (`SheetModal`, `CalendarDateField`, `Banner`, `FormField`, `InsetWell`, `SectionHeader`, `EmptyState`, `FilterChips`, `SegmentedControl`, and cross-platform `toast` + root `Toaster` backed by `sonner-native` on native and `sonner` on web).
11. `projection-read-model` - Introduce CQRS separation with a disposable local SQLite + Drizzle (`sqlite-proxy`) Read Store (`src/database/`), `ProjectionCoordinator` latest-wins write-time materialization, offline-first TanStack Query read hooks (`src/features/read-model/`), `O(M)` runtime horizon/inflation/expenses modifiers, cached `Intl.NumberFormat` formatters, write-time `isDirty` / `draftStatusById` + debounced draft persistence with `flush()`, and decomposition of `src/features/portfolio/` into `portfolio/`, `instrument-editor/`, and `balance-override/`.
12. `portfolio-instruments-ui` - Instrument list and CRUD (term deposit, savings account, planned instrument) backed by `src/features/read-model/` queries and decomposed `portfolio/`, `instrument-editor/`, and `balance-override/` modules, capability flags, interest/maturity routing, force balance override, and `react-native-ui-datepicker` integration.
13. `cash-flows-ui` - Recurring and one-off contribution/withdrawal rules UI.
14. `draft-controls-ui` - Global draft bar (unsaved changes indicator persisted across restarts, save baseline, revert to last saved state) and item-level draft indicators (`Edited` / `New` badges and card highlights in `Portfolio` and `Maturities` reading precomputed `draftStatusById`).
15. `onboarding-and-empty-states` - First-run Overview onboarding empty state (`Add first instrument` + `Import JSON backup`) and dedicated empty states for `Portfolio` (instruments and cash-flow rules) and `Maturities`.
16. `overview-projection-chart` - Overview screen layout shell, header actions (`Search` and `Maturities` bell with urgent dot indicator), Hero KPIs, adaptive effective yield (`weightedAverageRate` + per-currency breakdown + `Effective Portfolio Yield` detail sheet with Fisher breakdown), and the interactive `react-native-svg` + D3 projection chart (`Capital` / `Monthly` metric switch, `Invested capital` vs `Earned interest` separation, `Accrued` / `Paid` monthly toggle, touch/mouse/keyboard scrubbing with readout/event pulses/point details, horizon sync, and horizon idle-capital warning) powered by materialized read-model hooks (`useForecastSeries`, `usePortfolioSummary`, `useMaturityEvents`).
17. `overview-widgets-and-actions` - Overview `Quick Actions` (`Add Deposit`, `Cash Flow`, `Override`, `Rollover`) with Portfolio `?action=...` deep-link handling, urgent idle/maturity banner, `Monthly Income` (`Now` / `Peak` / `End` bar comparison with sharp-drop alert and Avg/Peak KPIs), clickable `Upcoming Maturities` widget deep-linking into `Maturities`, Overview `Instruments` summary list (`All` / `Deposits` / `Savings` filters, portfolio share bars, `Manage` link), and interactive micro-sparkline details across Overview and Portfolio.
18. `maturity-planning-ui` - Upcoming maturity calendar/list backed by `useMaturityEvents` with the maturity risk summary (`Unplanned income at risk`, `Principal across events`, `Preserved by plans`), filterable month-grouped chronological timeline (`All` / `Action needed` / `Planned`), Overview `?focus=<id>` deep-link highlighting and auto-selection, `Before / After Rollover Impact` comparison card, and 3-option `Plan Maturity` editor (`Planned rollover` with rate/term presets/opening addition/interest routing, `Transfer to savings`, or `Leave idle`) with live monthly/annual impact preview.

### Phase 4 - Composable Calculation Modes (Vertical Slices)

19. `mode-toggles-and-deltas` - Composable `O(M)` runtime calculation mode modifier pipeline (`src/features/read-model/modifiers/`) and Overview Projection Modifiers panel (`After-Tax` toggle + 3-state `Off` / `Official` / `Personal` inflation selector with live preview deltas and `nominal -> after-tax -> real` effective yield readout).
20. `tax-mode` - Universal configurable tax engine (country presets, custom overrides/brackets/exemption/timing) and tax settings UI.
21. `inflation-mode` - Official and personal/real inflation purchasing-power engine and inflation settings UI (editable official and personal annual rates with live real-yield preview under the active tax preset).
22. `expenses-overlay-mode` - Monthly expenses coverage semicircle gauge on Overview (`Covered` / `Shortfall` status, passive income vs manual target, surplus/shortfall, `Edit` link to Settings), crossover date, inline `Target` reference-line toggle on the `Monthly` projection chart, optional inflation indexing of the monthly target (`Index target with active inflation`), spend-from-yield drawdown engine, and expenses settings UI with live coverage progress preview.

### Phase 5 - Portability, Polish & MVP Release

23. `app-settings-and-backup` - Settings screen (language switcher, display currency, manual FX rate editor with live conversion preview and `-1`/`+1` step buttons), Data & Backup summary (`Schema version`, `Last JSON export`), Zod-validated JSON backup export/import (with pre-import replacement summary preview), and destructive Reset Portfolio confirmation flow.
24. `responsive-polish-and-qa` - Mobile and web responsive QA, edge-case hardening, live recalculation and preview-delta performance checks, and build verification.
25. `mvp-release-packaging` - App icons, splash screen, `app.json` release metadata (iOS, Android, Web), static web SPA deployment configuration, and production release build verification.

## 2. Post-MVP (Future Iterations)

- Reinvestment Impact analysis (compounding vs simple interest comparison).
- Rate Sensitivity / Stress Test (global rate shift for open-ended accounts and future rollovers).
- Target Income / Capital Reverse Calculator (Goal Calculator).
- Parallel scenario comparison ("Plan A" vs "Plan B").
- Additional currencies and languages beyond `RUB`/`USD` and `en`/`ru`.
- Optional multi-device cloud sync.
- Extended instrument terms (promotional rate periods, balance-tiered interest rates).

## 3. Out of Scope / Non-Goals (MVP)

- Light theme and theme switching (dark-only UI in MVP).
- Manual transaction ledger or payout confirmation journal.
- Open-banking or automatic bank account synchronization.
- Backend server, user accounts, or cloud sync.
- Market-priced volatile assets (equities, crypto, mark-to-market bonds).
- Automatic live FX rate feeds (editable manual FX rates only in MVP).
