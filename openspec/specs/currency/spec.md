# currency Specification

## Purpose

Provides a pure TypeScript extensible currency registry (`RUB`, `USD`), deterministic minor-unit rounding, editable manual FX rate management with validation, a `createCurrencyConverter` abstraction for offline conversion, and Zustand-backed UI hooks shared by the simulation engine and UI.

## Requirements

### Requirement: Pure TypeScript Extensible Currency Registry

The currency domain types, registry (`RUB` with symbol `₽` and `minorUnitDigits: 2`, `USD` with symbol `$` and `minorUnitDigits: 2`), `DEFAULT_DISPLAY_CURRENCY` (`"RUB"`), and pure FX/rounding utilities MUST have zero React, Expo, Zustand, storage, Zod, or `dayjs` imports, and adding a currency to the registry SHALL propagate to `CurrencyCode` and require localized currency names at compile time.

#### Scenario: Importing currency registry and FX utilities in pure simulation context

- **WHEN** pure TypeScript modules or unit tests import currency definitions and converter helpers
- **THEN** the modules execute without React, Expo, Zustand, storage, Zod, or `dayjs` dependencies and expose `RUB` and `USD` metadata with `DEFAULT_DISPLAY_CURRENCY` equal to `"RUB"`

#### Scenario: Adding a new currency to the registry

- **WHEN** a new currency code is added to the registry definition
- **THEN** `CurrencyCode` includes the new code automatically and TypeScript enforces matching localized currency names in all i18n dictionaries

### Requirement: Deterministic Currency Minor-Unit Rounding

The rounding helper SHALL round numeric values deterministically to the target currency's `minorUnitDigits` (handling negative amounts, binary floating-point edge cases such as `1.005`, and zero-minor-unit currencies) and SHALL normalize `-0` to `0`.

#### Scenario: Rounding monetary amounts and negative zero

- **WHEN** rounding `1.005`, `-12.345`, or `-0.001` for a 2-decimal currency (`RUB` or `USD`)
- **THEN** `1.005` rounds to `1.01`, `-12.345` rounds to `-12.35`, and `-0.001` normalizes to unsigned `0`

### Requirement: Editable Manual FX Rate Table and Validation

Manual FX rates SHALL be stored as an immutable `FxRateTable` (`{ baseCurrency, rates }` defaulting to `1 USD = 90 RUB`), where `updateFxRate` returns an updated table preserving consistency for base, inverse, and cross-rate edits, `resetFxRates` restores defaults, and invalid rates (`<= 0`, `NaN`, `Infinity`, or `from === to`) throw a `RangeError`.

#### Scenario: Updating and resetting manual FX rates

- **WHEN** `updateFxRate` updates the `USD` -> `RUB` rate to `95` or updates the inverse `RUB` -> `USD` rate to `0.01`, and later `resetFxRates` is called
- **THEN** `updateFxRate` returns a new `FxRateTable` without mutating the input, `getFxRate` returns the updated rate and its consistent reciprocal, and `resetFxRates` restores `1 USD = 90 RUB`

#### Scenario: Rejecting invalid FX rate inputs

- **WHEN** `updateFxRate` or `validateFxRateTable` receives a rate `<= 0`, `NaN`, `Infinity`, or a self-rate (`from === to`)
- **THEN** the operation throws a `RangeError`

### Requirement: Offline Currency Converter Abstraction

`createCurrencyConverter(fxRates)` SHALL bind and validate an `FxRateTable` once and return an immutable `CurrencyConverter` (`fxRates`, `getRate`, `convert`, `withRate`), where `convert(amount, from, to, options?)` returns `amount` verbatim when `from === to`, computes `amount * (rates[to] / rates[from])` across distinct currencies, preserves full precision by default, optionally rounds to minor units when `{ round: true }`, and normalizes `-0` to `0`.

#### Scenario: Converting canonical USD deposit to RUB display currency

- **WHEN** creating a converter with the canonical default rate (`1 USD = 90 RUB`), converting `5000` from `"USD"` to `"RUB"`, and converting `450000` from `"RUB"` back to `"USD"`
- **THEN** `converter.convert(5000, "USD", "RUB")` returns `450000` and `converter.convert(450000, "RUB", "USD")` returns `5000`

#### Scenario: Identity conversion without floating-point drift

- **WHEN** calling `converter.convert(123456.7890123, "RUB", "RUB")`
- **THEN** the converter short-circuits with `getRate("RUB", "RUB") === 1` and returns `123456.7890123` verbatim

#### Scenario: Precision preservation vs explicit minor-unit rounding and immutable rate updates

- **WHEN** calling `converter.convert(100, "RUB", "USD")` with default options versus `{ round: true }`, or calling `converter.withRate("USD", "RUB", 95)`
- **THEN** default options return full precision (`100 / 90`), `{ round: true }` returns `1.11`, and `withRate` returns a new converter instance without mutating the original converter

### Requirement: Zustand Currency State and Ergonomic UI Hooks

The application SHALL store `displayCurrency` (default `"RUB"`) and `fxRates` (default `1 USD = 90 RUB`) in the Zustand settings store with `setDisplayCurrency`, `setFxRate`, and `resetFxRates` actions, and SHALL expose granular selector hooks (`useDisplayCurrency`, `useFxRates`, `useCurrencyActions`, `useCurrencyConverter`) alongside `useDisplayMoney()` bound to store state so UI components convert and format money without passing `fxRates` or `displayCurrency` manually.

#### Scenario: Converting and formatting into display currency via useDisplayMoney

- **WHEN** a component uses `useDisplayMoney()` with default store state (`displayCurrency: "RUB"`, `1 USD = 90 RUB`, `locale: "en"`) and calls `toDisplay(5000, "USD")` and `formatDisplay(5000, "USD")`
- **THEN** `toDisplay` returns `450000` and `formatDisplay` formats `450,000.00` in `RUB` without passing `fxRates` or `displayCurrency` to the call

#### Scenario: Updating display currency and FX rate in store

- **WHEN** `setDisplayCurrency("USD")` or `setFxRate("USD", "RUB", 92)` is called via `useCurrencyActions()`
- **THEN** `useDisplayCurrency()`, `useCurrencyConverter()`, and `useDisplayMoney()` reflect the updated currency and FX rate while unrelated `locale` selectors remain untouched
