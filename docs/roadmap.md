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

### Phase 3 - Core Portfolio & Projection UI

9. `portfolio-instruments-ui` - Instrument list and CRUD (term deposit, savings account, planned instrument), capability flags, interest/maturity routing, force balance override, and `react-native-ui-datepicker` integration.
10. `cash-flows-ui` - Recurring and one-off contribution/withdrawal rules UI.
11. `draft-controls-ui` - Global draft bar (unsaved changes indicator persisted across restarts, save baseline, revert to last saved state).
12. `onboarding-and-sample-portfolio` - Empty state and anonymized sample portfolio loader.
13. `projection-dashboard` - Main nominal projection dashboard with KPIs, `react-native-svg` + D3 capital and monthly income charts/timeline, and horizon selector.
14. `maturity-planning-ui` - Upcoming maturity calendar/list, income drop-off visibility, successor deposit planning, and before/after delta comparison.

### Phase 4 - Composable Calculation Modes (Vertical Slices)

15. `mode-toggles-and-deltas` - Composable calculation mode modifier pipeline and live preview delta toggles UI.
16. `tax-mode` - Universal configurable tax engine (country presets, custom overrides/brackets/exemption/timing) and tax settings UI.
17. `inflation-mode` - Official and personal/real inflation purchasing-power engine and inflation settings UI.
18. `expenses-overlay-mode` - Monthly expenses coverage percentage, surplus/shortfall, crossover date, spend-from-yield drawdown engine, and expenses settings UI.

### Phase 5 - Portability, Polish & MVP Release

19. `app-settings-and-backup` - Settings screen (language switcher, display currency, manual FX rate editor) and Zod-validated JSON backup export/import.
20. `responsive-polish-and-qa` - Mobile and web responsive QA, edge-case hardening, live recalculation and preview-delta performance checks, and build verification.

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
