# Proposal

## Why

Once a user adds their first instrument, the Overview tab currently renders only a placeholder line instead of the primary portfolio projection experience. Delivering the Overview layout shell, hero KPIs, adaptive effective yield breakdown, and interactive projection chart makes the simulator's core value - live compound-interest forecasting across horizons, invested principal vs earned interest separation, and accrued vs paid income timing - immediately visible and interactive on iOS, Android, and Web.

## What Changes

- **Overview Layout Shell & Header Actions**: Replace the non-empty Overview placeholder with a responsive layout shell (single-column on mobile/tablet, two-column forecast-dominant desktop layout ready for upcoming Overview widgets), a horizon-synced forecast date-range subtitle spanning the anchor month to the final plotted horizon month, a `Search` header action navigating to Portfolio, and a `Maturities` bell header action with an urgent dot indicator when idle capital exists or an unplanned fixed-term deposit matures within 30 calendar days.
- **Hero KPIs**: Render the anchor-date portfolio balance (`totalActiveCapital + idleCapital`) with integer/decimal/currency typography separation, total instrument count, and current monthly passive income (`+X / mo now`), anchored strictly to `calculationAnchorDate`.
- **Adaptive Effective Yield & Detail Sheet**: Display the portfolio's active-balance-weighted nominal yield (`weightedAverageRate`) with per-currency weighted rates inline (adapting between compact mobile and desktop layouts), and open an `Effective Portfolio Yield` detail sheet showing the Fisher breakdown (`Weighted nominal yield`, `After-tax`, `Real yield`) and per-currency breakdown with active manual FX context.
- **Interactive Projection Chart (`react-native-svg` + D3)**: Build a cross-platform interactive projection chart powered by `useForecastSeries`, `usePortfolioSummary`, and `useMaturityEvents` supporting:
  - `Capital` / `Monthly` metric switching (`Invested capital` dashed comparison in `Capital` mode; `Accrued` / `Paid` toggle with opposite-basis dashed comparison in `Monthly` mode).
  - Horizon presets (`1Y`, `18M`, `3Y`, `5Y`) synchronized with `workingDraft.horizonMonths` without triggering projection re-materialization.
  - Touch/pan, mouse/pointer, and keyboard scrubbing with an ivory readout bubble, vertical guide, active point marker, event pulse bars, accessible slider semantics, and a live point-detail strip.
  - Horizon summary (`By <endLabel>`, `Invested capital` split into opening + net contributions, `Earned interest` with percentage on invested) and a horizon idle-capital warning when maturing deposits leave idle capital at `0%` before horizon end.
- **Out of Scope (deferred to later roadmap slices)**:
  - Overview Quick Actions (`Add Deposit`, `Cash Flow`, `Override`, `Rollover`), Portfolio `?action=...` deep-link handling, urgent idle/maturity banner, `Monthly Income` bar widget, `Upcoming Maturities` widget, Overview `Instruments` summary list, and interactive sparkline details (`overview-widgets-and-actions`).
  - Interactive `After-Tax` toggle, `Off` / `Official` / `Personal` inflation selector, and live preview deltas (`mode-toggles-and-deltas`, `tax-mode`, `inflation-mode`).
  - Monthly expense coverage gauge and inline `Target` reference-line toggle on the Monthly chart (`expenses-overlay-mode`).
  - Post-MVP analysis modes (Reinvestment Impact, Rate Sensitivity, Target Reverse Calculator, scenario comparison).

## Capabilities

### New Capabilities

- `overview-projection-chart`: Non-empty Overview screen layout shell, header actions (`Search` and `Maturities` bell with urgent indicator), anchor-date hero KPIs, adaptive effective yield with `Effective Portfolio Yield` Fisher breakdown sheet, and interactive D3 + SVG projection chart with horizon sync, `Capital`/`Monthly` + `Accrued`/`Paid` switching, scrubbing, invested-vs-earned summary, and horizon idle-capital warning.

### Modified Capabilities

- `i18n`: Extend `Locale-Aware Currency, Number, and Percentage Formatting` to support optional `notation: "compact"` on number and currency formatters (including `compact` parts in `formatCurrencyParts` and `0` default minimum fraction digits in compact mode) while reusing the cached `Intl.NumberFormat` pool.

## Impact

- **UI & Feature Modules**: `src/features/overview/` (new layout, hero KPIs, effective yield line & detail sheet, projection chart, horizon summary, and pure series/formatting/geometry utilities) and `src/features/overview/components/screen.tsx`.
- **Read-Model Consumption**: Consumes existing `usePortfolioSummary`, `useForecastSeries`, `useMaturityEvents`, `useReadModelStatus`, `computeHorizonSummaryWithModes`, `useHorizonMonths`, `useCalculationAnchorDate`, `useInstruments`, `useFxRates`, `useCurrencyConverter`, and `computeEffectiveYield` without changing `src/database/` schemas or `src/features/projection-engine/` simulation math.
- **i18n**: Extends `src/i18n/models/format.ts` and `src/i18n/format.ts` with optional compact notation, reuses existing keys (`templates.forecastRange`, `templates.ratePerAnnum`, `portfolio.summary.perCurrencyRate`, `common.seeAll`, `counts.*`), and adds localized `en` and `ru` strings under `overview.*` in `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts`.
- **Dependencies**: Uses already-installed `react-native-svg`, `d3-scale`, `d3-shape`, `react-native-gesture-handler`, `lucide-react-native`, and `expo-router`; no new packages required.
