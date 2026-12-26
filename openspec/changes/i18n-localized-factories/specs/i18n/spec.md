# Spec Delta: i18n

## ADDED Requirements

### Requirement: Pure Locale Bundle and Localized Factory Composition

The localization core SHALL expose a pure, store-free `I18n` bundle (`{ locale, t, formatters }`) cached per locale via `getI18n(locale)` so repeated lookups for the same locale return the identical bundle reference and pure `(i18n: I18n) => T` factories can be evaluated deterministically across locales without React or storage dependencies.

#### Scenario: Per-locale caching and round-trip identity of I18n bundles

- **WHEN** a caller requests `getI18n("en")`, then `getI18n("ru")`, and then `getI18n("en")` again
- **THEN** both `"en"` calls return the identical `I18n` reference with `locale: "en"` and English `t`/`formatters`, and `"ru"` returns a distinct `I18n` reference with `locale: "ru"` and Russian `t`/`formatters`

#### Scenario: Isolated multi-locale evaluation without mutating global state

- **WHEN** a caller evaluates `factory(getI18n("en"))` and `factory(getI18n("ru"))` directly in unit tests
- **THEN** both localized outputs are produced deterministically without reading or mutating `useSettingsStore`

### Requirement: Imperative Store-Backed Runtime Accessors

The localization runtime (`@/i18n/runtime`) SHALL serve as the single entry point for store-backed imperative accessors (`getCurrentI18n`, `getLocalized`, `t`, `getT`, `getFormatters`) decoupled from React for non-render side effects, returning the active locale's cached `I18n` bundle or factory output at call time, while `@/i18n/hooks` exposes React hooks exclusively.

#### Scenario: Reading active locale in imperative side effects

- **WHEN** `useSettingsStore` switches from `"en"` to `"ru"` and a side-effect handler calls `getCurrentI18n()`, `getLocalized(factory)`, or `t(key)`
- **THEN** each call resolves against `"ru"` using the cached Russian `I18n` bundle

#### Scenario: Capturing a consistent locale snapshot across asynchronous operations

- **WHEN** a caller stores `const before = getLocalized(factory)` while locale is `"en"`, then locale switches to `"ru"`, and a deferred handler captures `const i18n = getCurrentI18n()` and creates `factory(i18n)`
- **THEN** `before` continues formatting in `"en"`, while both `i18n.t(...)` and `factory(i18n)` in the deferred handler format consistently in `"ru"`

## MODIFIED Requirements

### Requirement: Zustand Localization Store Integration and Granular Hooks

The application SHALL store the active `locale` (defaulting to `"en"`) and `setLocale` action in the Zustand settings store, register the `ru` locale for `dayjs`, and expose granular selector hooks (`useLocale`, `useLocaleDefinition`, `useSetLocale`, `useT`, `useFormatters`, `useI18n`, `useLocalized`) that require no React Context provider and subscribe strictly to `locale` state.

#### Scenario: Reading and updating locale via granular hooks

- **WHEN** a component uses `useLocale()`, `useLocaleDefinition()`, `useT()`, `useFormatters()`, `useI18n()`, or `useLocalized(factory)` with an unchanged domain prop reference and `setLocale("ru")` is called via `useSetLocale()`
- **THEN** the hooks return `"ru"`, `firstDayOfWeek: 1`, and updated Russian translations, formatters, `I18n` bundle, and localized factory output without requiring any React Context wrapper

#### Scenario: Isolating locale subscribers from currency updates

- **WHEN** `displayCurrency` or `fxRates` changes in the settings store while `locale` remains unchanged
- **THEN** `useLocale()`, `useT()`, `useFormatters()`, and `useI18n()` return identical references and locale-only subscriber components do not rerender
