# Spec Delta: i18n

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Zustand Localization Store Integration and Granular Hooks

The application SHALL store the active `locale` (defaulting to `"en"`) and `setLocale` action in the Zustand settings store, register the `ru` locale for `dayjs`, and expose granular selector hooks (`useLocale`, `useLocaleDefinition`, `useSetLocale`, `useT`, `useFormatters`, `useI18n`) that require no React Context provider and subscribe strictly to `locale` state.

#### Scenario: Reading and updating locale via granular hooks

- **WHEN** a component uses `useLocale()`, `useLocaleDefinition()`, `useSetLocale()`, `useT()`, `useFormatters()`, or `useI18n()` with an unchanged domain prop reference and `setLocale("ru")` is called via `useSetLocale()`
- **THEN** the hooks return `"ru"`, `firstDayOfWeek: 1`, and updated Russian translations, formatters, and `I18n` bundle without requiring any React Context wrapper

#### Scenario: Isolating locale subscribers from currency updates

- **WHEN** `displayCurrency` or `fxRates` changes in the settings store while `locale` remains unchanged
- **THEN** `useLocale()`, `useLocaleDefinition()`, `useT()`, `useFormatters()`, and `useI18n()` return identical references and locale-only subscriber components do not rerender
