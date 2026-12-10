# i18n Specification

## Purpose

Provides typed multi-language localization (`en` default, `ru` built in, extensible), CLDR pluralization, locale-aware numeric/currency/percentage/calendar-date formatting, and Zustand-backed granular React hooks across iOS, Android, and Web.

## Requirements

### Requirement: Supported Locales and Default Fallback

The localization system SHALL support `en` (default, `en-US`, week starting Sunday) and `ru` (`ru-RU`, week starting Monday) in an extensible locale registry, and SHALL normalize case-insensitive language or region tags to a supported locale while falling back to `en` for unsupported or empty inputs.

#### Scenario: Resolving supported and regional locale tags

- **WHEN** a caller resolves `"en"`, `"en-US"`, `"en-GB"`, `"ru"`, or `"ru-RU"` (in any letter case)
- **THEN** `"en"`, `"en-US"`, and `"en-GB"` resolve to `"en"`, and `"ru"` and `"ru-RU"` resolve to `"ru"`

#### Scenario: Falling back to default locale for unsupported inputs

- **WHEN** a caller resolves an unsupported or empty locale tag such as `"de"`, `"fr-FR"`, or `""`
- **THEN** the resolver returns the default locale `"en"`

### Requirement: Typed Keyed Translation Dictionaries and Parity

The localization system SHALL maintain keyed translation dictionaries for `en` and `ru` covering shared navigation labels, common actions, working-draft controls, date picker placeholder, localized currency names for every registered currency, rate/period templates, mode labels, and pluralized counters, and SHALL enforce compile-time structural parity across all locales.

#### Scenario: Compiling dictionaries with matching keys and entry kinds

- **WHEN** TypeScript type checks the `en` and `ru` translation dictionaries
- **THEN** every key, placeholder parameter shape, and entry kind (string vs plural template) present in `en` is present in `ru` and every registered currency has a localized name in both dictionaries

#### Scenario: Missing translation key in a non-default dictionary

- **WHEN** a key or currency name is added to `en` or the currency registry without a matching entry in `ru`
- **THEN** `npm run types` fails at compile time until `ru` defines the matching key

### Requirement: Interpolation and CLDR Pluralization

The translator SHALL interpolate `{{param}}` placeholders verbatim without altering numeric values and SHALL select plural forms using CLDR `Intl.PluralRules` for the active locale, falling back to `other` if a specific plural category is omitted.

#### Scenario: Interpolating template parameters verbatim

- **WHEN** translating a template such as `"Forecast · {{range}}"` or `"{{rate}}% p.a."` with parameter values
- **THEN** every `{{param}}` placeholder is replaced with its stringified parameter value while leaving integer identifiers such as `"2027"` ungrouped

#### Scenario: Resolving Russian and English CLDR plural categories

- **WHEN** translating a pluralized counter such as `instruments` or `months` with counts `0`, `1`, `2`, `5`, `11`, `21`, `22`, and `25`
- **THEN** English selects `one` for `1` and `other` for all other counts, while Russian selects `one` for `1`/`21`, `few` for `2`/`22`, and `many` for `0`/`5`/`11`/`25`

### Requirement: Locale-Aware Currency, Number, and Percentage Formatting

The formatting module SHALL provide `Intl.NumberFormat`-backed formatters for currencies, structured currency parts, numbers, and decimal-ratio percentages respecting the active locale's separators and currency symbols, normalizing `-0` (including values rounding to zero) to unsigned `0`, and returning structured integer, decimal, sign, and currency parts for styled KPI rendering.

#### Scenario: Formatting currencies in English and Russian locales

- **WHEN** formatting `1000000` in `RUB` and `5000` in `USD` under `en` and `ru`
- **THEN** `en` uses comma thousand separators and dot decimal separators, `ru` uses non-breaking space grouping, comma decimal separators, and currency symbols (`₽` / `$`), and signed formatting includes explicit `+` or `-` signs for non-zero values

#### Scenario: Normalizing negative zero in formatted outputs

- **WHEN** formatting `-0` or `-0.001` with 2 decimal fraction digits
- **THEN** the formatted output renders as unsigned zero without a leading minus sign

#### Scenario: Extracting structured currency parts for Hero KPI rendering

- **WHEN** requesting structured currency parts for a monetary amount
- **THEN** the result exposes separate `integerPart`, `decimalPart`, `currencyPart`, `signPart`, and raw `Intl.NumberFormatPart` entries without requiring regex parsing by UI components

#### Scenario: Formatting decimal-ratio percentages

- **WHEN** formatting `0.125` as a percentage in `en` and `ru`
- **THEN** `en` renders `12.5%` and `ru` renders `12,5` followed by `%` with locale-appropriate spacing

### Requirement: Timezone-Free ISO Calendar Date Formatting

The calendar date formatter SHALL use `dayjs` in strict UTC mode to validate `YYYY-MM-DD` strings against the Gregorian calendar (rejecting malformed or impossible dates with a `RangeError`) and format dates using `en` and `ru` locale presets (`medium`, `monthYear`, `numeric`) without timezone or DST drift.

#### Scenario: Formatting valid calendar dates in English and Russian presets

- **WHEN** formatting `"2027-04-30"` or leap-day `"2028-02-29"` under `en` and `ru` regardless of the host environment's local timezone
- **THEN** `"2027-04-30"` formats as `"Apr 30, 2027"` in `en` and `"30 апр. 2027"` in `ru` for `medium`, `"Apr 2027"` / `"апр. 2027"` for `monthYear`, and `"04/30/2027"` / `"30.04.2027"` for `numeric` without shifting days

#### Scenario: Rejecting malformed or impossible calendar dates

- **WHEN** passing `"2026-02-30"`, non-leap `"2026-02-29"`, `"2027-4-30"`, `"2026-13-01"`, or `"not-a-date"` to `formatCalendarDate`
- **THEN** the formatter throws a `RangeError`

### Requirement: Zustand Localization Store Integration and Granular Hooks

The application SHALL store the active `locale` (defaulting to `"en"`) and `setLocale` action in the Zustand settings store, register the `ru` locale for `dayjs`, and expose granular selector hooks (`useLocale`, `useLocaleDefinition`, `useSetLocale`, `useT`, `useFormatters`) that require no React Context provider and subscribe strictly to `locale` state.

#### Scenario: Reading and updating locale via granular hooks

- **WHEN** a component uses `useLocale()`, `useLocaleDefinition()`, `useT()`, or `useFormatters()` and `setLocale("ru")` is called via `useSetLocale()`
- **THEN** the hooks return `"ru"`, `firstDayOfWeek: 1`, and Russian translations/formatters without requiring any React Context wrapper

#### Scenario: Isolating locale subscribers from currency updates

- **WHEN** `displayCurrency` or `fxRates` changes in the settings store while `locale` remains unchanged
- **THEN** the `locale` selector state remains identical so components subscribed only to `useLocale`, `useT`, or `useFormatters` do not receive changed values
