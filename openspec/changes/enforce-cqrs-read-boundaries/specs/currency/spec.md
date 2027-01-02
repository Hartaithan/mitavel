## MODIFIED Requirements

### Requirement: Zustand Currency State and Ergonomic UI Hooks

The `setDisplayCurrency`, `setFxRate`, and `resetFxRates` commands (`useCurrencyActions`) SHALL mutate the Zustand settings store (defaults `"RUB"`, `1 USD = 90 RUB`). Currency read hooks (`useDisplayCurrency`, `useFxRates`, `useCurrencyConverter`, `useDisplayMoney`) SHALL read display currency, rates, and multipliers solely from a consistent SQLite snapshot and distinguish ready, pending, and error states without passing `fxRates` manually.

#### Scenario: Converting and formatting into display currency via useDisplayMoney

- **WHEN** SQLite has published `"RUB"` and `1 USD = 90 RUB` while locale `"en"` is active
- **THEN** the ready `useDisplayMoney` operations `toDisplay(5000, "USD")` and `formatDisplay(5000, "USD")` return `450000` and `450,000.00` formatted in `RUB` without passing `fxRates` or `displayCurrency`

#### Scenario: Updating display currency and FX rate in store

- **WHEN** the user selects `"USD"` or updates the `USD` to `RUB` rate to `92` via currency commands
- **THEN** once published to SQLite, `useDisplayCurrency`, `useCurrencyConverter`, and `useDisplayMoney` transition atomically to the new snapshot without triggering locale-only subscribers
- **AND** before publication completes, components never substitute default rates or apply the new rate to a prior snapshot's totals

#### Scenario: Delayed or failed FX publication

- **WHEN** settings accept a new FX rate while SQLite publication is delayed or fails
- **THEN** existing totals continue displaying only with their prior currency and rates alongside an updating or error indicator, and actions depending on unconfirmed rates are blocked
- **AND** when no usable snapshot exists, pending or error feedback with retry is shown
- **AND** retrying publishes the latest accepted settings without re-issuing a command, re-running numeric projection, or blocking independent `draft`-scoped editors
