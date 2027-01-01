# Design: Overview Projection Chart

## Context

See `proposal.md` for motivation and scope, and `specs/overview-projection-chart/spec.md` + `specs/i18n/spec.md` for normative behavior.

Currently `src/features/overview/components/screen.tsx` renders `OverviewOnboardingEmptyState` when `workingDraft.instruments` is empty and a placeholder text string when non-empty. All underlying data infrastructure is already in place:

- Read-model hooks (`src/features/read-model/hooks/`): `usePortfolioSummary()` (anchor-date month 0 totals, weighted nominal rate, per-currency rates, idle capital), `useForecastSeries(months)` (aggregated display-currency rows for `monthIndex = 1..months` up to 120 months), `useMaturityEvents(params)` (maturity events with `monthIndex`, `date`, `actionKind`, `instrumentName`, `principalDisplay`), and `useReadModelStatus()`.
- Existing read-model modifier: `computeHorizonSummaryWithModes(rows)` in `src/features/read-model/modifiers/horizon-summary.ts` already computes `totalAccruedInterestDisplay`, `totalPaidInterestDisplay`, `totalNetContributionsDisplay`, `endingCapitalDisplay`, and `endingIdleCapitalDisplay` in a single pass.
- Write-layer selectors & actions (`src/hooks/use-portfolio.ts`, `src/hooks/use-currency.ts`): `useInstrumentCount()`, `useCalculationAnchorDate()`, `useHorizonMonths()`, `usePortfolioActions().setHorizonMonths`, `useDisplayCurrency()`, `useFxRates()`, `useCurrencyConverter()`.
- Pure domain utilities: `computeEffectiveYield` (`src/features/projection-engine/utils/effective-yield.ts`), `addMonths`, `addDays`, `diffDays` (`src/features/projection-engine/utils/calendar-date.ts`).
- Design source of truth: `design/DESIGN.md` (sections 2, 3, 4, 5, 7, 8, 9, 10) and `design/mockups/overview/index.html`.
- Code-style constraints (`docs/code-style.md` and `AGENTS.md`): anti-formal decomposition, type-only `models/*.ts`, zero exported types from runtime files, `const` arrow functions, React Compiler (no unnecessary `useMemo`/`useCallback`), canonical Tailwind tokens/classes, `useThemeColor` + `toSvgId` + percentage `Stop` offsets for `react-native-svg`, and pure `(i18n: I18n, ...)` formatting helpers.

## Goals / Non-Goals

**Goals:**

- Deliver the complete non-empty Overview projection vertical slice (`overview-projection-chart`) matching `design/DESIGN.md` and `design/mockups/overview/index.html` across iOS, Android, and Web.
- Match existing component composition patterns (`PortfolioScreen`, `SummarySection`, `PortfolioHeaderActions`, `SummaryCopperGlow`) and reuse existing i18n keys (`templates.forecastRange`, `templates.ratePerAnnum`, `portfolio.summary.perCurrencyRate`, `common.seeAll`, `counts.*`) and `computeHorizonSummaryWithModes`.
- Keep all series derivation, D3 path/scale geometry, and localized formatting in pure, unit-testable TypeScript modules under `src/features/overview/utils/`.
- Maintain full `en` and `ru` localization, `tabular-nums` alignment, accessible adjustable chart scrubbing, and responsive mobile/desktop parity.

**Non-Goals:**

- No changes to `src/database/` schema, Drizzle queries, or `src/features/projection-engine/` math.
- No implementation of Overview Quick Actions, urgent banner, Monthly Income bars, Upcoming Maturities widget, Overview Instruments list, or Portfolio `?action=...` deep-link handling (reserved for `overview-widgets-and-actions`).
- No interactive After-Tax or Inflation mode controls or Monthly Expenses target line (reserved for `mode-toggles-and-deltas` and `expenses-overlay-mode`); the yield model and detail sheet consume `computeEffectiveYield` with inactive defaults (`afterTaxEnabled: false`, `inflationBasis: "off"`) so future mode integration is additive.
- No speculative promotion of `ProjectionChartScrubber` to `src/ui/` or `src/components/`: `overview-projection-chart` is the only scrubbed chart in MVP (item 17's `Monthly Income` bars and item 22's expense gauge are static, and item 22's `Target` line reuses this same `ProjectionChart`). Keep the scrubber's props domain-agnostic so promoting it post-MVP is a simple file move if a second scrubbed chart is added.

## Mockup-to-App Mapping

Reference mockup: `design/mockups/overview/index.html` and `design/DESIGN.md` (sections 3, 4, 8, 9).

| Mockup Region                                                                                                                                      | App Component (`src/features/overview/`)                                                                                                                                                   | UI Primitives & Tokens                                                                                                                                 | Data / Actions                                                                                                                                                      |
| :------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Header subtitle & right actions (`Search`, `Maturities` bell + urgent dot)                                                                         | `OverviewHeaderActions` inside `ScreenContainer` (`title`, `subtitle`, `headerRight`)                                                                                                      | `Button` (`variant="ghost"`, `bg-glass-control`, `min-h-11 min-w-11 lg:h-9 lg:w-9 lg:min-h-9 lg:min-w-9`), `Icon` (`Search`, `Bell`), `bg-primary` dot | `useCalculationAnchorDate()`, final plotted `monthKey`, `usePortfolioSummary()`, `maturityEventsForBell`, `router.push("/portfolio")`, `router.push("/maturities")` |
| Forecast backdrop (`640x1000` gradient + radial glow + lower fade)                                                                                 | `ForecastBackdrop`                                                                                                                                                                         | `react-native-svg` (`Defs`, `LinearGradient`, `RadialGradient`, `Stop`, `Rect`), `useThemeColor`, `toSvgId`                                            | Pure visual backdrop (`pointerEvents="none"`, hidden from a11y tree); full-bleed `< 640px`, edge-faded `>= 1024px`                                                  |
| Hero balance, instrument count, `+X / mo now`                                                                                                      | `OverviewHeroBalance`                                                                                                                                                                      | `Text` (`font-figure`, `text-foreground`, `tabular-nums`, `text-positive`), `Icon` (`ArrowUpRight`)                                                    | `PortfolioSummaryReadModel`, `instruments.length`, `useI18n()` (`currencyDisplay: "code"`, 2 decimals, `{ signed: true }` on monthly income)                        |
| Inline effective yield (mobile compact button / desktop chain + currency rates button)                                                             | `OverviewEffectiveYieldLine` (wraps trigger in uncontrolled `EffectiveYieldSheet`)                                                                                                         | `Pressable`, `Text` (`font-figure`, `tabular-nums`), `Icon` (`Info`)                                                                                   | `PortfolioSummaryReadModel`, `computeEffectiveYield`                                                                                                                |
| `Effective Portfolio Yield` detail sheet                                                                                                           | `EffectiveYieldSheet` (uncontrolled `<SheetModal>` + `<SheetModalTrigger asChild>`)                                                                                                        | `SheetModal`, `SheetModalTrigger`, `SheetModalContent`, `SheetModalHeader`, `SheetModalTitle`, `SheetModalDescription`, `SheetModalBody`               | `PortfolioSummaryReadModel`, `EffectiveYieldResult`, `useFxRates()`, `useCurrencyConverter()`, `useI18n()`                                                          |
| `Projection` header + `Capital`/`Monthly` switch, horizon selector (`1Y`, `18M`, `3Y`, `5Y`), legend / `Accrued`-`Paid` switch, point detail strip | `ProjectionChart` composing `projection-chart-controls.tsx` (`ProjectionSectionHeader`, `ProjectionChartControls`) and `projection-chart-overlays.tsx` (`ProjectionPointDetail`, overlays) | `Pressable`, `Text` (`tabular-nums`, `bg-chip-active`, `bg-background/45`)                                                                             | Local `metric` (`"capital" \| "monthly"`), local `monthlyBasis` (`"accrued" \| "paid"`), `useHorizonMonths()`, `usePortfolioActions().setHorizonMonths`             |
| Interactive D3 + SVG plot, Y-ticks, X-dates, readout bubble, marker, vertical guide, event pulses, scrubber                                        | `ProjectionChartSvg` + `ProjectionChartScrubber` (`*.shared.ts` / `*.tsx` / `*.web.tsx`)                                                                                                   | `react-native-svg`, `d3-scale`, `d3-shape`, `react-native-gesture-handler`, `useThemeColor`, `toSvgId`                                                 | Derived `ProjectionChartPoint[]` from `usePortfolioSummary`, `useForecastSeries(horizonMonths)`, `maturityEventsForChart`                                           |
| Horizon summary (`By <endLabel>`, `Invested capital` / `Earned interest` 2-col split, idle warning)                                                | `ProjectionHorizonSummary`                                                                                                                                                                 | `Text` (`font-figure`, `tabular-nums`), `Banner` (`variant="warning"`) with `BannerIcon`, `BannerContent`, `BannerDescription`                         | `ProjectionHorizonSummaryData` derived via `computeHorizonSummaryWithModes(rows)` + opening capital + `maturityEventsForChart`                                      |
| Loading & error states                                                                                                                             | `OverviewLoadingSkeleton`, `OverviewErrorFallback`, `OverviewReadErrorBanner` in `overview-states.tsx`                                                                                     | `EmptyState`, `Banner` (`variant="negative"`), skeleton blocks                                                                                         | `useReadModelStatus()`, query `isError` / `isPending`                                                                                                               |

Note on desktop header budget: `ScreenContainer` already renders `HeaderForecastContext` (`Forecast from`, `Display`, `Manual FX`) alongside `headerRight` (`stacked` at `1024px-1279px`, `inline` at `>= 1280px`). `OverviewHeaderActions` keeps two compact icon buttons so header wrapping remains clean across all breakpoints.

## Decisions

### 1. Module & File Organization under `src/features/overview/`

Follow the existing feature slice structure (`src/features/portfolio/`) and `docs/code-style.md` rules:

- `src/features/overview/models/overview.ts` - type-only module for shared feature types (`ProjectionMetric`, `MonthlyBasis`, `HorizonPreset`, `ProjectionChartPoint`, `ProjectionChartGeometry`, `ProjectionChartTick`, `ProjectionChartPulseBar`, `ProjectionHorizonSummaryData`, `ProjectionChartScrubberProps`, `OverviewForecastState`). File-local `*Props` stay private above each component.
- `src/features/overview/constants/horizons.ts` - single source of truth for horizon presets (`12 -> "1Y"`, `18 -> "18M"`, `36 -> "3Y"`, `60 -> "5Y"`), chart constants (`PLOT_POINT_INSET = 10`, `MOBILE_PLOT_BLEED = 16`, `PLOT_HEIGHT = 240`, `URGENT_MATURITY_WINDOW_DAYS = 30`, tick thinning thresholds `540` and `320`).
- `src/features/overview/utils/projection-series.ts` - pure functions building `Capital` (`0..N`) and `Monthly` (`1..N`) series, separating `maturityEventsForChart` and `maturityEventsForBell`, indexing chart maturity events once into a `ReadonlyMap<number, readonly MaturityEventRow[]>`, computing the urgent bell flag via `diffDays`, and building `ProjectionHorizonSummaryData` by reusing `computeHorizonSummaryWithModes(rows)`.
- `src/features/overview/utils/chart-geometry.ts` - pure D3 geometry helper (`d3-scale` `scaleLinear`, `d3-shape` `line`/`area` with `curveMonotoneX`, decorative horizontal overscan extensions, adaptive Y-axis ticks with zero-span fallback, X-axis label thinning indices, event pulse bar geometry, scale-side collision check, bubble edge clamping, and clamped `x -> index` inversion).
- `src/features/overview/utils/overview-format.ts` - pure `(i18n: I18n, ...)` localized formatting helpers for forecast date range subtitle (via `templates.forecastRange` and `formatCalendarDate("${monthKey}-01", "monthYear")`), short month-year chart labels, adaptive compact axis/delta amounts, per-currency rate summaries (reusing `portfolio.summary.perCurrencyRate`), active manual FX context line, single/multi-event point-detail strings, and shared `normalizeDisplayedZero` / `resolveSignedToneClass` helpers.
- `src/features/overview/hooks/use-overview-maturities.ts` & `src/features/overview/hooks/use-overview-forecast.ts` - two focused read-boundary hooks (matching `PortfolioScreen`'s per-slice query pattern): `useOverviewMaturities(summary, chartHorizonMonths)` provides `{ byMonth, hasUrgentMaturity }` with graceful maturity-query degradation without duplicating `usePortfolioSummary()`, and zero-arg `useOverviewForecast()` returns a discriminated `OverviewForecastState` (`loading` | `error` | `ready`) carrying `hasUrgentMaturity` across all variants, guarding transient display-currency mismatches between `summary` and `forecastRows`, preserving `chartHorizonMonths = forecastRows.length` during horizon shrink placeholders, and exposing `forecastRows`, `maturityEventsByMonth`, `horizonSummary`, and `isStaleError` so `OverviewForecastScreen` stays stateless and chart metric/basis toggles stay local to `ProjectionChart`.
- `src/features/overview/components/` - focused components:
  - `screen.tsx`
  - `overview-states.tsx` (`OverviewLoadingSkeleton`, `OverviewErrorFallback`, `OverviewReadErrorBanner`)
  - `overview-header-actions.tsx` (`OverviewHeaderActions`)
  - `forecast-backdrop.tsx` (`ForecastBackdrop`)
  - `overview-hero-balance.tsx` (`OverviewHeroBalance`)
  - `overview-effective-yield-line.tsx` (`OverviewEffectiveYieldLine`)
  - `effective-yield-sheet.tsx` (`EffectiveYieldSheet`)
  - `projection-chart-scrubber.shared.ts`, `projection-chart-scrubber.tsx`, `projection-chart-scrubber.web.tsx`
  - `projection-chart-svg.tsx` (`ProjectionChartSvg`)
  - `projection-chart-controls.tsx` (`ProjectionSectionHeader`, `ProjectionChartControls`)
  - `projection-chart-overlays.tsx` (`ProjectionChartYTicks`, `ProjectionChartXLabels`, `ProjectionChartGuide`, `ProjectionChartMarker`, `ProjectionChartReadout`, `ProjectionPointDetail`)
  - `projection-chart.tsx` (`ProjectionChart`)
  - `projection-horizon-summary.tsx` (`ProjectionHorizonSummary`)

**Rationale**: Keeps pure D3 math and domain derivation decoupled from React Native layout and SVG rendering, makes every edge case directly unit-testable without DOM/SVG mocks, and avoids any catch-all `build*Presentation` bag (`docs/code-style.md#decomposition`).

### 2. Series Semantics, Earned Interest, and Maturity Event Split

- **`Capital` metric (`monthIndex = 0..N`)**:
  - Prepends an opening point (`monthIndex = 0`, `monthKey = calculationAnchorDate.slice(0, 7)`, `totalCapital = openingActive + openingIdle`, `investedCapital = totalCapital`, `earnedInterest = 0`) to `forecastSeries.rows` (`monthIndex = 1..N`).
  - Cumulative `earnedInterest` at each point `k` (`1..N`) is the running sum of `row.accruedInterestDisplay` over months `1..k`. This ensures (a) `earnedInterest` at the final point `N` matches `computeHorizonSummaryWithModes(rows).totalAccruedInterestDisplay` identically, and (b) instruments that route interest to `withdraw` / `withdraw_fallback` still report real earned interest rather than understating it via `totalCapital - investedCapital`.
  - Known limitation (no DB schema change in item 16): standalone future-starting planned instruments with `balance > 0` enter `activeBalance` on `startDate` without a cash-flow event, so `totalCapital` reflects their opening balance while `investedCapital` reflects anchor opening capital plus cash flows.
- **`Monthly` metric (`monthIndex = 1..N`)**:
  - Uses `forecastSeries.rows` (`monthIndex = 1..N`) directly, plotting `accruedInterestDisplay` for `Accrued` and `paidInterestDisplay` for `Paid`, with the opposite basis always rendered as the dashed comparison curve (including when `paid === 0` for `at_maturity` deposits).
  - Forecast range subtitle and `By <endLabel>` always derive from `calculationAnchorDate` and the final plotted row's `monthKey` (e.g., `Oct 2026 - Mar 2028` for `calculationAnchorDate: "2026-10-01"` and `horizonMonths: 18`), staying 100% consistent with the final chart point even on mid-month anchors where `queryForecastSeries(horizonMonths)` caps at `monthIndex <= horizonMonths`.
- **Single maturity query with strict client-side split**:
  - Compute `horizonEndDate = addMonths(calculationAnchorDate, horizonMonths)` and `urgentWindowEndDate = addDays(calculationAnchorDate, 30)`, then query `useMaturityEvents({ upToDate: horizonEndDate >= urgentWindowEndDate ? horizonEndDate : urgentWindowEndDate })` (ISO `YYYY-MM-DD` strings compare lexicographically, covering February 28-day 1-month horizons cleanly).
  - Split results explicitly in `projection-series.ts`:
    - `maturityEventsForChart`: strictly `event.monthIndex >= 1 && event.monthIndex <= horizonMonths`, indexed once into a `ReadonlyMap<number, readonly MaturityEventRow[]>`. Events outside the horizon or with `monthIndex === 0` never leak into chart pulses or point details.
    - `maturityEventsForBell`: `0 <= diffDays(calculationAnchorDate, event.date) <= 30` and `(event.actionKind === "withdraw" || event.actionKind === "withdraw_fallback")`. Urgent indicator is `summary.idleCapital > 0 || maturityEventsForBell.length > 0`.
  - Known limitation: `MaturityEventRow` does not expose `withdrawnAmount` for partial rollovers, so a partial rollover leaving cash idle triggers the urgent bell once `idleCapital > 0`.
- **Event pulses & multi-event point details**:
  - Only months with maturity events (`maturityEventsByMonth.get(point.monthIndex)`) render visible copper pulse bars (`chart-nominal`):
    - No events -> no baseline dot/bar rendered on the chart.
    - Only planned rollover/transfer events -> elevated height (`0.78`) with `chart-nominal`.
    - At least one `withdraw` / `withdraw_fallback` event -> peak height (`0.9`) with `chart-nominal`.
  - When a month has 1 maturity event, `ProjectionPointDetail` names the instrument and outcome; when 2+ maturity events fall in the same month, it names the first instrument plus `+N more` (localized) so text stays compact and never clips.

### 3. Responsive Layout, 1:1 Plot SVG, and Error/Loading Hierarchy

- **Layout**: `OverviewScreen` uses `ScreenContainer` with `title={t("nav.overview")}`, `subtitle`, and `headerRight` (`OverviewHeaderActions` when non-empty). Non-empty body wraps the primary forecast column in `min-w-0 flex-1` inside a `lg:flex-row lg:items-start lg:gap-8 xl:gap-12` container so `overview-widgets-and-actions` can add the desktop side column (`lg:w-80 xl:w-90`) as a direct sibling without reworking measurement or backdrop geometry.
- **Error & Loading Hierarchy** (encapsulated in `useOverviewForecast`, matching `PortfolioScreen` and `SummarySection`):
  1. If `readModelStatus === "error"`, render `OverviewErrorFallback` immediately (since `useReadModelQuery` disables queries when `readModelStatus === "error"`).
  2. If `summaryQuery.data` and `forecastQuery.data` are both available (with `forecastQuery.data.rows.length > 0`), render the projection dashboard (keeping previous values during live recalculation via `keepPreviousData`), showing a non-blocking `OverviewReadErrorBanner` (`Banner variant="negative"`) if either core query has `isError`.
  3. If core queries have no data and either has `isError` (or `forecastQuery.data` resolved with empty rows for a non-empty portfolio), render `OverviewErrorFallback`.
  4. Otherwise render `OverviewLoadingSkeleton` while initial queries are pending.
  5. If only `useMaturityEvents` fails, degrade gracefully (`maturityEvents = []`) without blocking Hero KPIs or the projection chart.
- **Plot SVG & Backdrop Geometry**:
  - `ForecastBackdrop` uses `viewBox="0 0 640 1000"` with `preserveAspectRatio="none"`, `RadialGradient` with `cx={467} cy={800} fx={467} fy={800} r={670}`, percentage `<Stop offset>` strings, and `toSvgId()`.
  - `ProjectionChartSvg` measures `columnWidth` via `onLayout` and renders with a **1:1 logical pixel `viewBox`** (`0 0 ${svgWidth} ${PLOT_HEIGHT}`, where `svgWidth = columnWidth + bleed * 2`, `bleed = isCompact ? MOBILE_PLOT_BLEED : 0`). Using a 1:1 `viewBox` ensures `PLOT_POINT_INSET = 10`, `<Rect width={2.5}>`, stroke widths (`2.25` / `1.5`), and desktop `12px`/`36px` edge fades render at exact proportions on iOS, Android, and Web without relying on `vectorEffect="non-scaling-stroke"`.
  - Real points map via `scaleLinear().domain([0, Math.max(points.length - 1, 1)]).range([bleed + PLOT_POINT_INSET, bleed + columnWidth - PLOT_POINT_INSET])` (centered at `bleed + columnWidth / 2` when `points.length === 1`), with decorative horizontal extensions to `0` and `svgWidth`.
  - Desktop (`>= 1024px`) edge fades apply SVG `<Mask maskUnits="userSpaceOnUse">` with percentage/pixel stops; verify rendering on Web, iOS, and Android.
  - Y-axis ticks: 5 ticks positioned inside the plot (left for `Capital`, right for `Monthly`) with `bg-glow-mid/70` pill backing. When `activeIndex` is on the scale side (`0` in `Capital`, `points.length - 1` in `Monthly` - including initial load of `Monthly`), shift ticks inward by `2 * PLOT_POINT_INSET + 4` (`24px`). Hide odd Y-ticks when `columnWidth < 320` and alternate X-date labels when `columnWidth < 540` (keeping first and last labels anchored cleanly, or a single centered label when `points.length === 1`).
  - Ivory readout bubble clamps horizontally within `[0, columnWidth - bubbleWidth]` (or percentage anchor translation matching the mockup) so long `en`/`ru` labels never clip on `320px` viewports.

### 4. Cross-Platform Chart Scrubbing (`*.shared.ts` / `*.tsx` / `*.web.tsx`)

- **State**: `scrub: { readonly key: string; readonly index: number | null }` keyed by `scrubResetKey = "${horizonMonths}:${metric}"` inside `ProjectionChartContent`. When `scrub.key !== scrubResetKey`, `setScrub({ key: scrubResetKey, index: null })` resets state during render (official React pattern, zero `useEffect` or `ref`) so switching `Capital -> Monthly -> Capital` or `18M -> 36M -> 18M` without scrubbing never resurrects a stale index. Effective `activeIndex` defaults to `points.length - 1` when `scrub.index === null`.
- **Shared contract (`projection-chart-scrubber.shared.ts`)**: Pure `clampIndex`, `xToPointIndex(x, plotWidth, inset, pointCount)`, and `stepIndex(current, direction, pointCount)` helpers; domain-agnostic `ProjectionChartScrubberProps` (`pointCount`, `activeIndex`, `plotWidth`, `inset`, `onIndexChange`, `accessibilityLabel`, `valueText`, `describedById`) in `models/overview.ts`.
- **Native (`projection-chart-scrubber.tsx`)**: `GestureDetector` with RNGH v3 `useCompetingGestures(panGesture, tapGesture)` (`usePanGesture` + `useTapGesture` with `runOnJS: true`), where `panGesture` sets `activeOffsetX: [-6, 6]` and `failOffsetY: [-12, 12]` so vertical scrolling wins on vertical swipes. Exposes `accessible`, `accessibilityRole="adjustable"`, `accessibilityLabel`, `accessibilityValue={{ min, max, now, text: valueText }}`, and `accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}` (no-op when `pointCount <= 1`).
- **Web (`projection-chart-scrubber.web.tsx`)**: Full-overlay transparent `<input type="range" min={0} max={Math.max(0, pointCount - 1)} step={1} value={activeIndex} disabled={pointCount <= 1} aria-label={accessibilityLabel} aria-valuetext={valueText} aria-describedby={describedById} />` with `useId()` for `describedById` and explicit thumb width `2 * inset` (`20px`) via CSS class so browser thumb geometry aligns exactly with `[inset, plotWidth - inset]` and `:focus-visible` outlines the plot container cleanly.

### 5. Compact Formatting in `src/i18n/format.ts` & Hero/FX Formatting

- Add optional `notation?: "standard" | "compact"` to `FormatNumberOptions` and `FormatCurrencyOptions` (`src/i18n/models/format.ts`) and pass it to `getNumberFormat` in `src/i18n/format.ts`:
  - In `resolveCurrencyFormatter`, when `options?.notation === "compact"` and `options.minimumFractionDigits === undefined`, default `minDigits` to `0` (preventing `"₽4.50M"`).
  - In `formatCurrencyParts`, collect `part.type === "compact"` into a new `readonly compactPart: string` field on `FormattedCurrencyParts` so compact suffixes (`K`, `M`, `тыс.`, `млн`) are never dropped.
  - In `normalizeFormattedZero`, when `notation === "compact"`, normalize only `Object.is(value, -0) || value === 0` to `0` without truncating small positive values.
- **Adaptive Y-axis tick precision**: In `chart-geometry.ts` / `overview-format.ts`, guard zero-span (`rawMax - rawMin <= 1e-9`) with a clean range fallback (e.g., `[0, Math.max(rawMax * 1.2, 1)]` when `rawMax > 0`, or `[0, 100]` when all values are `0`) and choose `maximumFractionDigits` (`0`, `1`, or `2`) based on formatted tick uniqueness so adjacent ticks never collapse into duplicate labels.
- **Hero & Horizon Summary formatting**:
  - Hero balance uses `formatCurrencyParts(totalCapital, displayCurrency, { currencyDisplay: "code", minimumFractionDigits: 2, maximumFractionDigits: 2 })` matching the mockup (`4,500,000.00 RUB`) and `PortfolioSummaryStrip` (`RUB` code), rendering `integerPart` + 72% `decimalPart` (`text-foreground`) + `currencyPart`.
  - Current monthly passive income, `netContributions`, and `earnedInterest` always use `{ signed: true }` without a hardcoded `+` prefix.
  - `earnedPctOnInvested` guards `investedCapital <= 0` by omitting the percentage line or displaying `0.0%` safely without `NaN` / `Infinity`.
- **Effective Yield Sheet & FX context**:
  - Computes converted display-currency balance for non-display currencies via `useCurrencyConverter().convert(entry.totalBalanceNative, entry.currency, displayCurrency)`.
  - Formats manual FX context for each non-display currency present in `summary.perCurrencyRates` using natural precision (up to 4 decimals when `rate < 1`, e.g., when `displayCurrency === "USD"`, so `1 RUB = 0.0111 USD` is not rounded to `0.01`).
  - Uses a clean generic Fisher equation note without hardcoded `6.8%` / `12.5%` rates (items 19-21 are not yet implemented).

### 6. Working Draft Dirty State on Horizon Change

- `workingDraft.horizonMonths` is part of `PortfolioSnapshot` and explicitly tracked by `isDirty` per `openspec/specs/portfolio-store-and-draft-state/spec.md` (`snapshot-equality.test.ts`). Selecting a horizon preset calls `setHorizonMonths(months)`, which updates `workingDraft.horizonMonths` without changing `simHash` (instant SQLite query, zero re-materialization) and surfaces `WorkingDraftBar` whenever `workingDraft.horizonMonths !== savedBaseline.horizonMonths`. This is an intentional alignment with the existing persisted draft contract.

## Risks / Trade-offs

- [Horizontal pan scrubbing vs vertical ScrollView conflict on iOS/Android] -> Mitigated by configuring `Gesture.Pan()` with `activeOffsetX([-6, 6])` and `failOffsetY([-12, 12])` so vertical scroll wins on vertical swipes and scrubbing activates cleanly on horizontal drags.
- [Web `<input type="range">` thumb inset drift] -> Mitigated by pinning `::-webkit-slider-thumb` / `::-moz-range-thumb` width to `2 * PLOT_POINT_INSET` (`20px`) and verifying edge-to-edge alignment in `projection-chart-scrubber.web.test.tsx`.
- [react-native-svg 15.16.0 fractional gradient offset bug & Android `<Mask>` luminance differences] -> Mitigated by using percentage strings (`"0%"`, `"35%"`, `"90%"`, `"100%"`) for all `<Stop offset>` values, passing `stopOpacity` separately, setting `fx={cx} fy={cy}` on `RadialGradient`, using `maskUnits="userSpaceOnUse"`, using a 1:1 pixel `viewBox` on `ProjectionChartSvg`, and generating unique IDs with `useId()` + `toSvgId()`.
- [Intl.NumberFormat `notation: "compact"` differences across Hermes / Node / browsers] -> Mitigated by testing both `en` and `ru` outputs in `src/i18n/format.test.ts` and adapting Y-tick fraction digits to avoid duplicate labels.
- [Mid-month anchor partial final month & partial rollover idle gap] -> Documented explicitly: chart and forecast range align strictly to `monthIndex = 1..horizonMonths` (never showing phantom events at `monthIndex > horizonMonths`), and partial rollovers trigger the urgent bell once `idleCapital > 0` without requiring a DB schema change in item 16.
