# Tasks

## 1. i18n Compact Formatting & Overview Copy

- [x] 1.1 Add optional `notation?: "standard" | "compact"` to `FormatNumberOptions` and `FormatCurrencyOptions` (`src/i18n/models/format.ts`) and wire it in `src/i18n/format.ts` (reusing the cached `Intl.NumberFormat` pool, defaulting `minimumFractionDigits` to `0` for compact currency, exposing `compactPart` in `formatCurrencyParts`, and preserving `-0` normalization); add unit tests in `src/i18n/format.test.ts` for `en` and `ru` compact numbers, currencies, and parts, and verify with `npm run check`.
- [x] 1.2 Add `en` and `ru` Overview projection/hero/yield/chart/summary/error localization keys in `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts` (reusing existing `templates.forecastRange`, `templates.ratePerAnnum`, `portfolio.summary.perCurrencyRate`, `common.seeAll`, and `counts.*` without duplication); verify parity and static checks with `npm run check`.

## 2. Overview Models, Constants & Pure Utilities

- [x] 2.1 Create type-only models in `src/features/overview/models/overview.ts`, horizon/chart constants in `src/features/overview/constants/horizons.ts`, and pure series/maturity/summary helpers in `src/features/overview/utils/projection-series.ts` (reusing `computeHorizonSummaryWithModes` and `diffDays`, building Capital `0..N` with cumulative accrued earned interest and Monthly `1..N`, splitting `maturityEventsForChart` vs `maturityEventsForBell` with February-safe query bound, and handling `investedCapital <= 0` and negative `netContributions`) with unit tests in `src/features/overview/utils/projection-series.test.ts`; verify with `npm run check`.
- [x] 2.2 Create pure D3 geometry utilities in `src/features/overview/utils/chart-geometry.ts` (1:1 pixel `scaleLinear`, `curveMonotoneX` line/area paths with decorative overscan extensions, zero-span fallback, adaptive non-duplicate Y-ticks, `< 540px` / `< 320px` thinning, scale-side collision check, bubble edge clamping, event pulse geometry, and `points.length === 1` guard) and pure `(i18n: I18n, ...)` formatters in `src/features/overview/utils/overview-format.ts` (including `${monthKey}-01`, multi-event detail formatting, and high-precision USD FX formatting) with co-located unit tests in `chart-geometry.test.ts` and `overview-format.test.ts`; verify with `npm run check`.
- [x] 2.3 Implement focused Overview read hooks `useOverviewMaturities` (`src/features/overview/hooks/use-overview-maturities.ts`, providing `{ byMonth, hasUrgentMaturity }` with February-safe maturity query bound and graceful degradation) and `useOverviewForecast` (`src/features/overview/hooks/use-overview-forecast.ts`, returning discriminated `OverviewForecastState` with loading/error/stale-error handling, `horizonSummary`, and only the active series for `(metric, monthlyBasis)`) with co-located tests in `use-overview-maturities.test.ts` and `use-overview-forecast.test.ts`; verify with `npm run check`.

## 3. Header Actions, Hero KPIs & Effective Yield Sheet

- [x] 3.1 Implement `OverviewHeaderActions`, `ForecastBackdrop`, and `OverviewHeroBalance` under `src/features/overview/components/` (`router.push("/portfolio")`, `router.push("/maturities")`, >=44px touch targets below `1024px`, urgent bell dot, `useThemeColor` + `toSvgId` + percentage `Stop` offsets, `currencyDisplay: "code"` 2-decimal hero balance, and signed monthly income without literal `+` on zero) with co-located tests; verify with `npm run check`.
- [x] 3.2 Implement `OverviewEffectiveYieldLine` and `EffectiveYieldSheet` under `src/features/overview/components/` (adaptive mobile/desktop inline yield, `SheetModal` mounted only while open, `computeEffectiveYield` with inactive defaults, generic Fisher note without hardcoded rates, `useCurrencyConverter().convert(...)` per-currency balances, FX context, and zero-active-capital handling) with co-located tests including sheet dismiss/focus behavior and `en`/`ru` localization; verify with `npm run check`.

## 4. Interactive D3 + SVG Projection Chart & Horizon Summary

- [x] 4.1 Implement domain-agnostic `ProjectionChartScrubber` (`src/features/overview/components/projection-chart-scrubber.shared.ts`, `projection-chart-scrubber.tsx` with RNGH v3 `useCompetingGestures(pan, tap)` + `accessibilityRole="adjustable"` actions, and `projection-chart-scrubber.web.tsx` with transparent `<input type="range">`, `2 * inset` thumb alignment, `useId()` `aria-describedby`, and `:focus-visible` outline) with unit tests in `projection-chart-scrubber.test.tsx` and `projection-chart-scrubber.web.test.tsx` covering clamping, 1-point no-op, and a11y steps; verify with `npm run check`.
- [x] 4.2 Implement `ProjectionChartSvg` (1:1 pixel `viewBox`, copper area + primary gradient + dashed comparison curve + event pulse bars + desktop SVG mask), `ProjectionChart` (`Capital`/`Monthly`, `Accrued`/`Paid`, horizon presets, `{ horizonMonths, chartMetric, index }` scrub state, scale-side tick shift on initial Monthly load, readout bubble, point-detail strip), and `ProjectionHorizonSummary` (`Banner variant="warning"` idle-capital callout) under `src/features/overview/components/` with co-located tests; verify with `npm run check`.

## 5. Overview Screen Integration & End-to-End Verification

- [ ] 5.1 Implement `OverviewLoadingSkeleton`, `OverviewErrorFallback`, and `OverviewReadErrorBanner` in `src/features/overview/components/overview-states.tsx`, wire the non-empty Overview layout shell and projection dashboard into `src/features/overview/components/screen.tsx` via `useOverviewMaturities` and `useOverviewForecast` (preserving `OverviewOnboardingEmptyState` + `WorkingDraftBar`), update and expand `src/features/overview/components/screen.test.tsx` covering full Overview flows in `en` and `ru`, and verify with `npm run check`.

## Workflow follow-up

- Review the updated planning artifacts and start implementation explicitly via `/openspec-apply-change` one atomic task per commit.
- Archive the change via `/openspec-archive-change` once all tasks and visual checks are complete.
