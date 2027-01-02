## MODIFIED Requirements

### Requirement: Horizon Synchronization with Working Draft

Overview SHALL provide horizon presets (`1Y`, `18M`, `3Y`, `5Y`) mapped to `12`, `18`, `36`, and `60` months. Selecting a preset SHALL update `workingDraft.horizonMonths`; the forecast range, chart series, horizon summary, idle-capital warning, and scrub cursor SHALL update atomically once SQLite publishes the new horizon, while retaining the prior consistent period during refresh.

#### Scenario: Switching projection horizon updates workingDraft and chart

- **WHEN** the user selects `3Y` while the published horizon is `18` months
- **THEN** `workingDraft.horizonMonths` becomes `36`, the published forecast subtitle and chart update atomically to 36 months, and the active scrub readout resets to the final month

#### Scenario: Resetting scrub position on external horizon change

- **WHEN** the user scrubs to an intermediate month and reverts the draft to a different horizon
- **THEN** the scrub cursor resets to the final point of the restored horizon without out-of-bounds errors

#### Scenario: Preserving custom non-preset horizon values

- **WHEN** SQLite publishes a valid non-preset horizon such as `24` months
- **THEN** the chart and horizon summary render 24 months with no preset marked active until the user selects one

### Requirement: Loading, Read-Model Error, Draft Continuity, and Localization

Overview SHALL keep previous consistent projection values visible during live recalculation, show a loading state while initial `forecast` data is pending, render a localized error fallback with retry when the `forecast` gate or unified Overview query fails without usable data, degrade gracefully when only maturity events fail, preserve the global working-draft bar, and localize all UI copy and accessible announcements in `en` and `ru`.

#### Scenario: Showing loading state before initial read-model data arrives

- **WHEN** the user opens Overview for a confirmed non-empty portfolio before initial Overview read-model data resolves
- **THEN** Overview displays a loading skeleton instead of empty or zeroed KPI and chart values

#### Scenario: Recovering cleanly when read-model status or core queries fail

- **WHEN** the `forecast` readiness gate is in `error`, or the Overview query fails without cached data, or the forecast series is unexpectedly empty for a non-empty portfolio
- **THEN** Overview displays a localized error fallback with retry and no `NaN` chart values while keeping header navigation accessible

#### Scenario: Degrading gracefully when only maturity events query fails

- **WHEN** core summary and forecast series reads succeed while maturity-event retrieval fails inside the Overview read
- **THEN** Overview continues rendering Hero KPIs, effective yield, horizon summary, `idleCapital > 0` urgency, and the projection chart without hiding core projection data

#### Scenario: Rendering Overview projection in Russian

- **WHEN** the active locale is `ru` and the user inspects Hero KPIs, effective yield sheet, projection chart, and horizon summary
- **THEN** all labels, dates, currency amounts, percentages, and accessible slider announcements render in Russian with localized separators and pluralization
