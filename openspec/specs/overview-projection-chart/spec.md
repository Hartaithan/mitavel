# overview-projection-chart Specification

## Purpose

Provides the non-empty Overview projection experience: header navigation actions with urgent maturity signaling, anchor-date hero KPIs, adaptive effective yield with a Fisher breakdown sheet, and an interactive multi-horizon projection chart separating invested capital from earned interest and accrued from paid monthly income.

## Requirements

### Requirement: Overview Forecast Header and Navigation Actions

When `workingDraft.instruments` is non-empty, the Overview header SHALL display a localized forecast month-range subtitle spanning `calculationAnchorDate` to the final plotted horizon month, a `Search` action navigating to Portfolio, and a `Maturities` action navigating to Maturities. The `Maturities` action SHALL display an urgent indicator when current idle capital is positive or at least one unplanned fixed-term maturity event falls within 0 to 30 calendar days of `calculationAnchorDate`.

#### Scenario: Rendering forecast subtitle and header actions on a non-empty portfolio

- **WHEN** the user opens Overview with at least one instrument, `calculationAnchorDate` set to `2026-10-01`, and an 18-month horizon whose final simulated month is `2028-03`
- **THEN** the Overview header displays a localized forecast range subtitle covering `Oct 2026` through `Mar 2028` along with accessible `Search` and `Maturities` actions

#### Scenario: Navigating from Overview header actions

- **WHEN** the user activates the `Search` action or the `Maturities` action in the Overview header
- **THEN** `Search` navigates to the Portfolio route and `Maturities` navigates to the Maturities route

#### Scenario: Showing urgent indicator on Maturities header action

- **WHEN** the portfolio has positive current idle capital or an unplanned fixed-term maturity (`withdraw` or `withdraw_fallback`) occurring between 0 and 30 calendar days after `calculationAnchorDate` (inclusive of day 0 and day 30)
- **THEN** the `Maturities` header action displays an urgent indicator

#### Scenario: Hiding urgent indicator when no urgent maturities or idle capital exist

- **WHEN** a non-empty portfolio has zero current idle capital and no unplanned fixed-term maturity occurring within 0 to 30 calendar days of `calculationAnchorDate` (including when maturities within 30 days have a planned rollover or transfer)
- **THEN** the `Maturities` header action omits the urgent indicator

### Requirement: Anchor-Date Hero KPIs

Overview SHALL display current total portfolio capital (`totalActiveCapital + idleCapital`) with currency code and 2 decimal places, total instrument count, and current monthly passive income anchored strictly to `calculationAnchorDate` in the active display currency. Signed KPI amounts SHALL omit leading `+` on zero, and changing the projection horizon SHALL NOT alter anchor-date hero KPIs.

#### Scenario: Displaying anchor-date balance, instrument count, and monthly income

- **WHEN** the user opens Overview for a non-empty portfolio in display currency `RUB`
- **THEN** Overview displays the anchor-date total portfolio balance in `RUB` (with separated integer, decimal fraction, and `RUB` code), the localized instrument count, and the signed current monthly passive income anchored to `calculationAnchorDate`

#### Scenario: Rendering zero current monthly passive income without a plus sign

- **WHEN** all instruments are planned for future dates or matured so current monthly passive income is `0`
- **THEN** Overview renders the current monthly passive income as unsigned `0` without a leading `+`

#### Scenario: Keeping hero KPIs invariant across horizon switches

- **WHEN** the user switches the projection horizon from `18M` to `5Y`
- **THEN** the anchor-date total portfolio balance, instrument count, and current monthly passive income remain unchanged while the projected forecast range and chart update

#### Scenario: Reflecting display currency or manual FX rate updates

- **WHEN** the user changes the display currency or a manual FX rate affecting multi-currency instruments (such as `Bank F USD Deposit`)
- **THEN** the hero total balance, current monthly passive income, and projection figures update to reflect the active display currency and manual FX rate

### Requirement: Adaptive Effective Yield and Fisher Detail Sheet

Overview SHALL display the portfolio's active-balance-weighted nominal annual yield with per-currency weighted nominal rates and open an `Effective Portfolio Yield` detail sheet on demand. The detail sheet SHALL show the Fisher breakdown (`Weighted nominal yield`, `After-tax`, `Real yield`), the Fisher equation note without hardcoded inflation rates, and per-currency active shares, balances, weighted rates, and manual FX context.

#### Scenario: Displaying inline effective yield and per-currency breakdown

- **WHEN** Overview renders a multi-currency portfolio containing `RUB` and `USD` active instruments
- **THEN** Overview displays the portfolio's weighted nominal annual rate and per-currency weighted nominal rates, with an accessible control to open the `Effective Portfolio Yield` detail sheet

#### Scenario: Opening and dismissing the Effective Portfolio Yield detail sheet

- **WHEN** the user activates the effective yield control on Overview while tax and inflation calculation modes are inactive
- **THEN** the `Effective Portfolio Yield` detail sheet opens showing weighted nominal yield, `After-tax` marked off and equal to nominal yield, `Real yield` marked off and equal to nominal yield via the Fisher equation, per-currency weighted rates with active shares and native/converted balances, and active FX context; dismissing the sheet returns focus to Overview without modifying `workingDraft`

#### Scenario: Rendering effective yield when active capital is zero

- **WHEN** all instruments are planned for future dates or matured so active capital at `calculationAnchorDate` is zero
- **THEN** Overview displays `0.00%` nominal yield without division-by-zero errors and omits per-currency active breakdown rows

### Requirement: Horizon Synchronization with Working Draft

Overview SHALL provide horizon presets (`1Y`, `18M`, `3Y`, `5Y`) synchronized with `workingDraft.horizonMonths` (`12`, `18`, `36`, `60`). Selecting a horizon preset SHALL update `workingDraft.horizonMonths`, update the forecast header range, chart series, horizon summary, and horizon idle-capital warning immediately, and reset any active chart scrub position to the new horizon end point.

#### Scenario: Switching projection horizon updates workingDraft and chart

- **WHEN** the user selects the `3Y` horizon preset while `workingDraft.horizonMonths` is `18`
- **THEN** `workingDraft.horizonMonths` becomes `36`, the forecast subtitle and projection chart update to 36 months, and the active readout resets to the 36-month end point

#### Scenario: Resetting scrub position on external horizon change

- **WHEN** the user scrubs to an intermediate month and then reverts `workingDraft` via the working-draft bar so `workingDraft.horizonMonths` changes
- **THEN** the chart resets its active readout to the final point of the restored horizon without out-of-bounds errors

#### Scenario: Preserving custom non-preset horizon values

- **WHEN** `workingDraft.horizonMonths` holds a valid non-preset integer (such as `24`)
- **THEN** Overview renders the 24-month projection chart and summary cleanly with no preset marked active until the user selects a preset

### Requirement: Interactive Projection Chart Modes and Comparison Series

The projection chart SHALL support switching between `Capital` (`0..N` starting at anchor date) and `Monthly` (`1..N` projected months) metrics. In `Capital` mode, the chart SHALL plot projected total capital alongside an invested-capital comparison series. In `Monthly` mode, the chart SHALL expose an `Accrued` / `Paid` basis switch and plot the selected monthly interest basis alongside a visible comparison series for the opposite basis even when values are zero.

#### Scenario: Viewing Capital projection with invested capital comparison

- **WHEN** `Capital` metric is active on Overview
- **THEN** the chart plots total projected capital from anchor date (`monthIndex = 0`) through the active horizon (`monthIndex = N`) alongside the invested capital comparison series, and hides the `Accrued` / `Paid` basis selector

#### Scenario: Switching between Capital and Monthly resets scrub position safely

- **WHEN** the user is inspecting the last point of `Capital` (`N + 1` points) and switches to `Monthly` (`N` points), or vice versa
- **THEN** the active point resets cleanly to the final point of the newly selected metric without index out-of-bounds errors

#### Scenario: Switching to Monthly projection with zero paid months and maturity lump sums

- **WHEN** a portfolio includes an instrument with `at_maturity` payout (so early months have `paid = 0` and `accrued > 0`) and the user toggles between `Accrued` and `Paid` in `Monthly` mode
- **THEN** the `Accrued` / `Paid` selector and basis description appear, the primary series switches between accrued and paid monthly interest, and the opposite-basis comparison series remains visible across all months including zero-value months

#### Scenario: Rendering a 1-month horizon in Monthly mode

- **WHEN** `workingDraft.horizonMonths` is `1` and `Monthly` mode is active (single plotted month)
- **THEN** the chart renders the single data point, readout, and date label cleanly without division-by-zero or axis-overlap errors

### Requirement: Interactive Chart Scrubbing, Event Pulses, and Accessible Controls

The projection chart SHALL support inspecting every real series point via touch/pan, mouse/pointer, and keyboard or assistive-technology adjustable controls without adding synthetic points, even when narrow viewports thin axis labels. Scrubbing SHALL update the readout bubble, active marker, vertical guide, accessible date-and-amount announcement, and point-detail strip (month, maturity context, comparison value), alongside baseline event pulse markers scoped strictly to the active horizon.

#### Scenario: Default active point at horizon end

- **WHEN** Overview finishes loading a portfolio projection without user scrubbing
- **THEN** the readout bubble, active marker, and point-detail strip display the final point of the active horizon without obscuring scale labels

#### Scenario: Scrubbing to an intermediate month with one or more maturity events

- **WHEN** the user scrubs via drag, pointer move, or keyboard/accessibility step actions to a month within the horizon where one or more deposits (such as `Bank B Deposit` and `Bank F USD Deposit`) mature
- **THEN** the readout bubble, vertical guide, accessible value text, and point-detail strip update immediately to that month's date, value, comparison figure, and maturity event summary, and maturity events outside the active horizon are excluded from chart pulses and point details

#### Scenario: Clamping scrub input to real horizon endpoints

- **WHEN** a user drags past the left or right edge of the chart plot or steps beyond the first or last point
- **THEN** the selected index clamps to `0` or `points.length - 1` without exposing decorative out-of-bounds extensions as selectable points

### Requirement: Horizon Summary and Idle-Capital Warning

Below the projection chart, Overview SHALL display a horizon summary showing projected ending capital, cumulative earned interest (cumulative accrued interest across the active horizon, consistent with the final point's earned interest), `Invested capital` broken down into opening capital and signed net contributions, and `Earned interest` with its percentage return on invested capital. When projected ending idle capital is positive, Overview SHALL display a horizon idle-capital warning.

#### Scenario: Separating invested capital from earned interest in horizon summary

- **WHEN** a portfolio has recurring contributions and interest accrual over an `18M` horizon
- **THEN** the horizon summary displays `Invested capital` equal to opening capital plus signed net contributions separately from cumulative `Earned interest`, along with the earned-interest percentage on invested capital

#### Scenario: Handling negative net contributions or non-positive invested capital

- **WHEN** scheduled withdrawals exceed opening capital and contributions so `netContributions` is negative or ending `investedCapital <= 0`
- **THEN** `netContributions` renders with a minus sign without a duplicate `+`, and the earned-interest percentage avoids division-by-zero or `NaN`

#### Scenario: Showing horizon idle-capital warning when deposits mature to idle

- **WHEN** one or more fixed-term deposits mature to idle (`withdraw` or `withdraw_fallback`) within the active horizon so projected ending idle capital is positive
- **THEN** Overview displays the horizon idle-capital warning reporting the projected idle capital amount at `0%`

#### Scenario: Omitting horizon idle-capital warning when no capital is idle at horizon end

- **WHEN** projected ending idle capital is zero at the end of the active horizon (for example, only savings accounts or fully rolled-over/transferred deposits)
- **THEN** Overview omits the horizon idle-capital warning

### Requirement: Loading, Read-Model Error, Draft Continuity, and Localization

Overview SHALL keep previous projection values visible during live recalculation, show a loading state while initial read-model data is pending, render a clear error fallback when `readModelStatus` is `error` or required summary/series queries fail, degrade gracefully if only maturity events fail, preserve the global working-draft bar whenever `workingDraft` differs from `savedBaseline`, and localize all labels, dates, units, and accessible announcements in `en` and `ru`.

#### Scenario: Showing loading state before initial read-model data arrives

- **WHEN** the user opens Overview with a non-empty portfolio before initial summary or forecast series queries resolve
- **THEN** Overview displays a loading skeleton instead of empty or zeroed KPI and chart values

#### Scenario: Recovering cleanly when read-model status or core queries fail

- **WHEN** `readModelStatus` is `error`, or summary/forecast series queries fail without cached data, or `forecastSeries.rows` is unexpectedly empty for a non-empty portfolio
- **THEN** Overview displays a localized error or fallback state without `NaN` chart values while keeping header navigation accessible

#### Scenario: Degrading gracefully when only maturity events query fails

- **WHEN** `usePortfolioSummary` and `useForecastSeries` succeed while `useMaturityEvents` fails
- **THEN** Overview continues rendering Hero KPIs, effective yield, and the projection chart without hiding core projection data

#### Scenario: Rendering Overview projection in Russian

- **WHEN** the active locale is `ru` and the user inspects the Overview hero KPIs, effective yield detail sheet, projection chart, and horizon summary
- **THEN** all labels, dates, currency amounts, percentages, and accessible slider announcements render in Russian with localized separators and pluralization
