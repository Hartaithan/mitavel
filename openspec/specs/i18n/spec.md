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

The formatting module SHALL provide `Intl.NumberFormat`-backed formatters for currencies, structured currency parts, numbers, and decimal-ratio percentages respecting the active locale's separators and currency symbols, supporting optional standard or compact notation (`notation: "standard" | "compact"`), normalizing `-0` (including values rounding to zero) to unsigned `0`, and returning structured integer, decimal, compact, sign, and currency parts for styled KPI rendering.

#### Scenario: Formatting currencies in English and Russian locales

- **WHEN** formatting `1000000` in `RUB` and `5000` in `USD` under `en` and `ru`
- **THEN** `en` uses comma thousand separators and dot decimal separators, `ru` uses non-breaking space grouping, comma decimal separators, and currency symbols (`₽` / `$`), and signed formatting includes explicit `+` or `-` signs for non-zero values

#### Scenario: Normalizing negative zero in formatted outputs

- **WHEN** formatting `-0` or `-0.001` with 2 decimal fraction digits
- **THEN** the formatted output renders as unsigned zero without a leading minus sign

#### Scenario: Extracting structured currency parts for Hero KPI rendering

- **WHEN** requesting structured currency parts for a monetary amount
- **THEN** the result exposes separate `integerPart`, `decimalPart`, `compactPart`, `currencyPart`, `signPart`, and raw `Intl.NumberFormatPart` entries without requiring regex parsing by UI components

#### Scenario: Formatting compact numbers and currencies in English and Russian

- **WHEN** formatting `4500000` with `notation: "compact"` via `formatNumber`, `formatCurrency`, or `formatCurrencyParts` under `en` and `ru`
- **THEN** compact suffixes (`M` / `K` in `en`, localized compact suffixes in `ru`) are preserved in both formatted strings and `formatCurrencyParts.compactPart`, default `minimumFractionDigits` is `0` when omitted in compact currency formatting, and `-0` still normalizes to unsigned `0`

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

The application SHALL store the active `locale` (defaulting to `"en"`) and `setLocale` action in the Zustand settings store, register the `ru` locale for `dayjs`, and expose granular selector hooks (`useLocale`, `useLocaleDefinition`, `useSetLocale`, `useT`, `useFormatters`, `useI18n`) that require no React Context provider and subscribe strictly to `locale` state.

#### Scenario: Reading and updating locale via granular hooks

- **WHEN** a component uses `useLocale()`, `useLocaleDefinition()`, `useSetLocale()`, `useT()`, `useFormatters()`, or `useI18n()` with an unchanged domain prop reference and `setLocale("ru")` is called via `useSetLocale()`
- **THEN** the hooks return `"ru"`, `firstDayOfWeek: 1`, and updated Russian translations, formatters, and `I18n` bundle without requiring any React Context wrapper

#### Scenario: Isolating locale subscribers from currency updates

- **WHEN** `displayCurrency` or `fxRates` changes in the settings store while `locale` remains unchanged
- **THEN** `useLocale()`, `useLocaleDefinition()`, `useT()`, `useFormatters()`, and `useI18n()` return identical references and locale-only subscriber components do not rerender

### Requirement: Pure Locale Bundle, Message Translation, and Locale-Aware Text Comparison

The localization core SHALL expose a pure, store-free `I18n` bundle (`{ locale, definition, t, formatters }`) cached per locale via `getI18n(locale)` so repeated lookups for the same locale return the identical bundle reference and pure `(i18n: I18n, ...)` formatting or sorting helpers can be evaluated deterministically across locales without React or storage dependencies. `LocaleFormatters` SHALL expose locale-aware `compareText(left, right)` (using a cached `Intl.Collator` with graceful fallback when `Intl.Collator` is unavailable), and the translator module SHALL expose `translateMessage(t, message, formatParam?)` for typed `TranslationMessage` payloads without requiring caller-side `Translator` type casts.

#### Scenario: Per-locale caching and round-trip identity of I18n bundles

- **WHEN** a caller requests `getI18n("en")`, then `getI18n("ru")`, and then `getI18n("en")` again
- **THEN** both `"en"` calls return the identical `I18n` reference with `locale: "en"`, `definition: LOCALES.en`, and English `t`/`formatters`, and `"ru"` returns a distinct `I18n` reference with `locale: "ru"`, `definition: LOCALES.ru`, and Russian `t`/`formatters`

#### Scenario: Isolated multi-locale evaluation without mutating global state

- **WHEN** a caller evaluates pure `(i18n: I18n, ...)` helpers with `getI18n("en")` and `getI18n("ru")` directly in unit tests
- **THEN** both localized outputs are produced deterministically without reading or mutating `useSettingsStore`

#### Scenario: Locale-aware text comparison with Hermes fallback

- **WHEN** a caller compares mixed-script and case-differing strings via `formatters.compareText(left, right)` under `"en"` and `"ru"` (both with and without `Intl.Collator` available)
- **THEN** `"en"` orders Latin before Cyrillic, `"ru"` orders Cyrillic before Latin, and ASCII case differences compare equal so tie-breakers remain deterministic

#### Scenario: Translating typed TranslationMessage payloads without casts

- **WHEN** a caller passes a `TranslationMessage` (with or without `params`, optionally supplying `formatParam`) to `translateMessage(i18n.t, message, formatParam)`
- **THEN** the message is interpolated cleanly in the bundle's locale with zero caller-side type casts

### Requirement: Minimal Imperative Store-Backed Runtime Snapshot

The localization runtime (`@/i18n/runtime`) SHALL expose `getCurrentI18n()` as the single store-backed imperative snapshot entry point decoupled from React for non-render side effects, returning the active locale's cached `I18n` bundle at call time, while `@/i18n/hooks` exposes React hooks exclusively.

#### Scenario: Reading active locale snapshot in imperative side effects

- **WHEN** `useSettingsStore` switches from `"en"` to `"ru"` and a side-effect handler calls `getCurrentI18n()`
- **THEN** it resolves against `"ru"` using the cached Russian `I18n` bundle

#### Scenario: Capturing a consistent locale snapshot across asynchronous operations

- **WHEN** a caller captures `const before = getCurrentI18n()` while locale is `"en"`, then locale switches to `"ru"`, and a deferred handler captures `const after = getCurrentI18n()`
- **THEN** `before` continues translating and formatting in `"en"`, while both `after.t(...)` and pure `(after, ...)` helpers in the deferred handler format consistently in `"ru"`
