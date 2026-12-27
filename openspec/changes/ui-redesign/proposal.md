# Proposal

## Why

The four references under `design/mockups/` now share a new visual system. Expo still uses the previous shell, summary cards and editor treatments, while only Portfolio has working screen content. Adopting the design here gives subsequent roadmap features a working cross-platform reference.

## What Changes

- Apply the shared dark canvas, financial typography, responsive navigation and header to all four routes. Move live display currency and FX from the desktop sidebar to the screen header and include the forecast start.
- Align existing fields, selectors, switches, feedback, dialogs and sheets across Web, iOS and Android. Preserve keyboard, focus, picker stacking, validation and guarded dismissal.
- Rebuild the Portfolio presentation around a single summary with accessible active-capital allocation by currency, a searchable instrument ledger and a responsive cash-flow section. Refresh add, edit, delete confirmation and reconciliation flows without changing the saved data contract.
- Document the remaining mockup regions and acceptance cases by named roadmap item in `design.md`. Keep the three placeholder bodies until their feature changes land.

### Out of scope

Draft controls and row badges, first-run onboarding and import, projections and per-instrument trend data, maturity planning, calculation modes, settings forms and backup operations stay with roadmap items 14-22. Keep current literal name and currency search. Routing and localized kind search require a separate read-model contract. Exclude preview controls, sample data, simulated actions, new financial rules, storage migrations and post-MVP analysis.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `design-system` - Load the figure font alongside Inter and keep offline startup and financial values readable through fallback.
- `app-shell` - Move live desktop context to each destination header and preserve navigation, focus and safe clearance across widths.
- `ui-primitives` - Preserve form interaction and accessible feedback through responsive changes and nested overlays.
- `portfolio-instruments-ui` - Report currency shares, handle absent or refreshing data and retain context while operating the ledger.
- `cash-flows-ui` - Keep the rules section independently usable alongside or after the ledger, including orphaned rules.

## Impact

A Phase 3 UI slice after `cash-flows-ui` and before `draft-controls-ui`. Affects `src/global.css`, font loading and dependencies, `src/features/app-shell/`, `src/ui/`, forms, Portfolio and its three editor flows, translations and tests. Extend the existing summary mapper and result type to expose shares from the same FX snapshot. No new query, public route, database schema, simulation or persistence change. The existing mockups and token file remain the visual references.
