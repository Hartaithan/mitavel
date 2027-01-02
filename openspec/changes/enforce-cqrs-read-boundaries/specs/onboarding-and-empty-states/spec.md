## MODIFIED Requirements

### Requirement: First-Run Overview Onboarding Empty State

Overview SHALL display its onboarding empty state only when SQLite confirms zero instruments, rendering the empty-state subtitle, primary `Add first instrument` action, secondary `Import JSON backup` action, and three product-capability highlights (tax and real inflation comparison, maturity drop-off alerts, and monthly expense coverage) without developer controls.

#### Scenario: Rendering Overview onboarding on a fresh empty portfolio

- **WHEN** the SQLite draft query confirms zero instruments
- **THEN** Overview displays the localized empty-state subtitle, onboarding prompt with `Add first instrument` and `Import JSON backup` actions, and the three capability highlights without developer menus or standalone date pickers

#### Scenario: Leaving Overview onboarding once an instrument exists

- **WHEN** SQLite confirms an instrument created on any screen or restored via revert
- **THEN** Overview exits the onboarding empty state and renders non-empty Overview content according to forecast readiness

#### Scenario: Pending or unavailable portfolio state on Overview

- **WHEN** Overview's initial SQLite draft count is still pending or SQLite is unavailable
- **THEN** Overview renders a loading or error state with retry instead of prompting to add a first instrument

### Requirement: Dedicated Maturities Empty State

Maturities SHALL display its empty-state subtitle, no-upcoming-maturities explanation, and primary `Add term deposit` action only when SQLite confirms no fixed-term deposits with `maturityDate >= calculationAnchorDate`.

#### Scenario: Showing Maturities empty state for an empty portfolio

- **WHEN** SQLite publishes an empty portfolio
- **THEN** Maturities displays the localized empty-state subtitle, explanation, and `Add term deposit` action

#### Scenario: Showing Maturities empty state when only savings accounts or already-matured deposits exist

- **WHEN** SQLite publishes only open-ended savings accounts or term deposits with `maturityDate < calculationAnchorDate`
- **THEN** Maturities displays the dedicated empty state with `Add term deposit`

#### Scenario: Showing non-empty Maturities content when an upcoming fixed-term deposit exists

- **WHEN** SQLite publishes an active or planned term deposit with `maturityDate >= calculationAnchorDate` (including `maturityDate === calculationAnchorDate`)
- **THEN** Maturities omits the empty state and displays non-empty content even if maturity falls beyond the active forecast horizon

#### Scenario: Updating Maturities empty state when calculationAnchorDate changes or draft reverts

- **WHEN** `calculationAnchorDate` moves past all deposit maturities or reverting restores upcoming deposits
- **THEN** Maturities updates upon SQLite draft publication without waiting for projection recalculation

#### Scenario: Pending or unavailable portfolio state on Maturities

- **WHEN** Maturities' initial SQLite upcoming-deposit check is still pending or SQLite is unavailable
- **THEN** Maturities renders a loading or error state with retry instead of claiming there are no upcoming maturities
