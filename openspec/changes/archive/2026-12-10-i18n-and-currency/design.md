# Design

## Context

Mitavel runs on Expo SDK 58 (`expo ~58.1.1`), React `19.3.0` with React Compiler enabled, React Native `0.88.1`, strict TypeScript `~6.0.3`, and Jest 30 + `jest-expo` (`tests/setup.ts`). ESLint enforces `func-style: "expression"` and `no-restricted-syntax` (arrow functions only outside `src/ui/`). `src/ui/calendar.tsx` and `src/ui/date-picker.tsx` already use `dayjs` and accept `locale` and `firstDayOfWeek` props. Neither `zustand` nor `zod` is installed yet; installing `zustand` now avoids building temporary React Context wrappers that would cause unnecessary re-renders and need replacement in Phase 2 (`portfolio-store-and-draft-state`). See [proposal.md](./proposal.md) for motivation and [specs/i18n/spec.md](./specs/i18n/spec.md) and [specs/currency/spec.md](./specs/currency/spec.md) for behavioral requirements.

## Goals / Non-Goals

**Goals:**

- Establish a pure TypeScript currency registry, deterministic minor-unit rounding, and `createCurrencyConverter(fxRates)` abstraction with zero React, Expo, Zustand, storage, Zod, or `dayjs` imports so `src/features/simulation-engine/` can import it directly in Phase 2.
- Establish zero-dependency typed `en` (default) and `ru` localization dictionaries with compile-time key/placeholder parity, `Intl.PluralRules` CLDR pluralization, `Intl`-backed formatters for currencies (including Hero KPI structured parts), numbers, and percentages, plus `dayjs`-backed strict UTC `YYYY-MM-DD` calendar date formatting.
- Provide a lightweight Zustand settings store (`useSettingsStore` in `src/store/settings.ts`) with granular selector hooks and an ergonomic `useDisplayMoney()` UI hook so components never pass `fxRates` or `displayCurrency` manually and never re-render on unrelated store slice updates.

**Non-Goals:**

- Persisting `locale`, `displayCurrency`, or `fxRates` to `expo-sqlite/kv-store` / `window.localStorage` or defining Zod schemas/migrations (Phase 2 `portfolio-store-and-draft-state`).
- Rendering Settings UI controls (Phase 5 `app-settings-and-backup`) or navigation shell layout (Phase 1 `app-shell`).
- Introducing third-party i18n runtime libraries (`i18next`, `react-intl`) or external FX rate APIs.

## Decisions

### 1. Pure TypeScript Module Layout and Import Boundaries

- **Decision**: Place currency domain types in `src/models/currency.ts`, currency registry and canonical defaults in `src/constants/currencies.ts`, and pure FX/rounding helpers (including `createCurrencyConverter`) in `src/utils/currency.ts`. Keep localization types, dictionaries, `createTranslator`, and formatters in `src/i18n/` (`types.ts`, `locales/`, `translator.ts`, `format.ts`), keep the Zustand settings store in `src/store/settings.ts`, and expose React selector hooks in `src/i18n/hooks.ts` and `src/hooks/use-currency.ts`.
- **Rationale**: Keeping currency types, defaults, and math strictly pure TypeScript prevents circular or runtime coupling when `src/features/simulation-engine/` imports `CurrencyCode`, `FxRateTable`, `createCurrencyConverter`, and `roundToCurrencyMinorUnits` in Phase 2. Isolating React hooks from `src/i18n/format.ts` and `src/i18n/translator.ts` also allows engine tests, formatters, and Node/Jest scripts to run without React or Zustand.
- **Alternatives considered**: Placing currency state and FX math inside React Context or Zustand actions directly would violate the engine purity boundary in `docs/architecture.md`.

### 2. Pivot-Based `FxRateTable` and `createCurrencyConverter` Abstraction

- **Decision**: Represent manual FX rates as `{ baseCurrency: CurrencyCode, rates: Record<CurrencyCode, number> }` where `rates[baseCurrency] === 1` and `rates[code]` is units of `code` per 1 unit of `baseCurrency`. Default to `DEFAULT_FX_RATES = { baseCurrency: "USD", rates: { USD: 1, RUB: 90 } }` and `DEFAULT_DISPLAY_CURRENCY = "RUB"`. Expose `createCurrencyConverter(fxRates: FxRateTable): CurrencyConverter` which validates `fxRates` once and returns an immutable converter object with:
  - `readonly fxRates: FxRateTable`
  - `getRate(from, to)`: returns `1` when `from === to`, otherwise `rates[to] / rates[from]`
  - `convert(amount, from, to, options?)`: short-circuits to `amount` verbatim when `from === to`, multiplies by `getRate(from, to)`, optionally rounds when `{ round: true }`, and normalizes `-0` to `0`
  - `withRate(from, to, rate)`: returns a new `CurrencyConverter` built from `updateFxRate(fxRates, from, to, rate)` without mutating the original
- **Rationale**: Binding `fxRates` once into `CurrencyConverter` eliminates threading `fxRates` into every conversion call inside the simulation engine and tests, while a pivot-anchored table guarantees internal cross-rate consistency (`A->B * B->C === A->C`), scales cleanly when new currencies are added, and serializes compactly to JSON/Zod in Phase 2.
- **Alternatives considered**: Passing `fxRates` into every standalone `convertCurrency(amount, from, to, fxRates)` call clutters simulation and UI call sites; storing an explicit `Record<string, number>` of every directed pair risks stale/asymmetric pairs.

### 3. Deterministic Minor-Unit Rounding and Precision Boundary

- **Decision**: Implement `roundToCurrencyMinorUnits(amount, currency)` using decimal exponent shifting (`shiftDecimalExponent` via scientific notation) with sign-preserving half-away-from-zero rounding, float64 integer-boundary early return (`>= 2^52`), finite-amount validation (`RangeError` on `NaN`/`Infinity`), and `-0` -> `0` normalization. Keep `converter.convert(...)` full-precision by default and apply minor-unit rounding only when `{ round: true }` is passed.
- **Rationale**: Matches `docs/architecture.md` ("Daily accrual accumulation runs in full JS floating-point precision with deterministic rounding to currency minor units at payout and display boundaries"), handles binary float edge cases (`1.005` -> `1.01`, `-12.345` -> `-12.35`), and remains extensible for `0`-minor-unit currencies.
- **Alternatives considered**: Using `Number.toFixed` + `parseFloat` introduces string allocations inside tight simulation loops and suffers from `1.005.toFixed(2) === "1.00"` in IEEE-754.

### 4. Zero-Dependency Typed i18n Dictionaries with Compile-Time Parity

- **Decision**: Define `en` (`src/i18n/locales/en.ts`) as the canonical dictionary (`as const`) and derive a mapped structural type `TranslationDictionary<typeof en>` requiring `ru` (`src/i18n/locales/ru.ts`) to define the exact same keys, entry types (`string` vs `PluralForms`), and nested `currencies` record mapped over `CurrencyCode`. Extract `{{param}}` parameter names via TypeScript template-literal types so `t(key, params)` enforces required parameters at compile time. Interpolate parameter values verbatim (`String(value)`) without implicit number formatting.
- **Rationale**: Zero runtime dependencies, full TypeScript 6 compile-time safety across locales and currencies, and predictable interpolation (passing `year: 2027` renders `"2027"`, never `"2,027"`, while explicitly formatted numbers use `formatNumber` / `formatCurrency` before passing to `t`). Foundational keys cover navigation (`overview`, `portfolio`, `maturities`, `settings`), common actions (`save`, `cancel`, `revert`, `seeAll`, `add`, `delete`, `edit`, `close`), working-draft bar (`unsavedChanges`, `saveBaseline`, `revert`), date picker (`pickDate`), currency names (`RUB`, `USD`), rate/period templates, mode labels, and pluralized counters (`instruments`, `months`, `days`, `maturities`).
- **Alternatives considered**: Runtime-only `i18next` with JSON files loses compile-time missing-key and placeholder checks and adds bundle overhead for only 2 MVP languages.

### 5. Cached `Intl` Numeric Formatters + `dayjs` Strict UTC Calendar Dates

- **Decision**:
  - In `src/i18n/format.ts`, cache `Intl.NumberFormat` and `Intl.PluralRules` instances keyed by `(localeTag, serializedOptions)` for `formatCurrency`, `formatCurrencyParts`, `formatNumber`, and `formatPercent` (ratio semantics: `0.125` -> `12.5%` / `12,5 %`). Default `currencyDisplay` to `"narrowSymbol"` so `RUB` renders `₽` and `USD` renders `$` consistently, normalize values rounding to zero (`-0`, `-0.001`) to unsigned `0`, and return `{ formatted, signPart, currencyPart, integerPart, decimalPart, parts }` from `formatCurrencyParts` for Hero KPI rendering per `design/DESIGN.md`.
  - For `formatCalendarDate(isoDate, locale, preset = "medium")`, extend `dayjs` with `dayjs/plugin/utc` and `dayjs/plugin/customParseFormat`, import `dayjs/locale/ru`, parse strictly via `dayjs.utc(isoDate, "YYYY-MM-DD", true)`, throw `RangeError` if `!parsed.isValid()`, and format with locale presets (`medium`: `en` -> `"MMM D, YYYY"` / `"Apr 30, 2027"`, `ru` -> `"D MMM YYYY"` / `"30 апр. 2027"`; `monthYear`: `"MMM YYYY"`; `numeric`: `en` -> `"MM/DD/YYYY"`, `ru` -> `"DD.MM.YYYY"`).
- **Rationale**: Using `dayjs` aligns with `src/ui/date-picker.tsx` and `src/ui/calendar.tsx`, avoids the `" г."` suffix and Node/Hermes ICU variance of `Intl.DateTimeFormat`, matches `design/DESIGN.md` date examples exactly (`Apr 30, 2027` / `30 апр. 2027`), and enforces strict Gregorian + UTC validation (`2026-02-29` and `2026-02-30` rejected cleanly).
- **Alternatives considered**: `Intl.DateTimeFormat` adds `" г."` in Russian short dates and requires manual `Date.UTC` round-trip validation despite `dayjs` already being in the bundle.

### 6. Zustand `useSettingsStore`, Granular Selectors, and `useDisplayMoney`

- **Decision**: Install `zustand` and create `src/store/settings.ts` (`useSettingsStore`) holding `locale` (`"en"`), `displayCurrency` (`DEFAULT_DISPLAY_CURRENCY` `"RUB"`), `fxRates` (`DEFAULT_FX_RATES`), and actions `setLocale`, `setDisplayCurrency`, `setFxRate`, `resetFxRates`. Expose:
  - `src/i18n/hooks.ts`: `useLocale()`, `useLocaleDefinition()`, `useSetLocale()`, `useT()`, `useFormatters()`, plus imperative `getT()` / `t()` for non-React callers (subscribing strictly to `s.locale` and memoizing `t`/`formatters` per locale).
  - `src/hooks/use-currency.ts`: granular hooks `useDisplayCurrency()`, `useFxRates()`, `useCurrencyActions()`, `useCurrencyConverter()` (memoized `createCurrencyConverter(fxRates)`), plus `useDisplayMoney()` returning `{ displayCurrency, convert, toDisplay, format, formatDisplay, formatDisplayParts }`.
- **Rationale**: Granular Zustand selectors eliminate the whole-tree re-render problem of React Context (changing `fxRates` never re-renders `useLocale`/`useT` subscribers or `useDisplayCurrency` badges; action-only consumers never re-render). `useDisplayMoney()` gives UI screens one concise hook for converting and formatting amounts into the user's active display currency and locale without passing `fxRates` or `displayCurrency` anywhere. In Phase 2 (`portfolio-store-and-draft-state`), `useSettingsStore` can be connected to Zod-validated synchronous persistence without changing any UI hook signatures.
- **Alternatives considered**: Temporary React Context providers (`I18nProvider` / `CurrencyProvider`) cause cascade re-renders on every state change and add throwaway wrapper code that Phase 2 would replace with Zustand anyway.

## Risks / Trade-offs

- **ICU / Hermes vs Node `Intl` numeric output differences** (e.g., `\u00A0` vs `\u202F` thin non-breaking space in `ru-RU` grouping) -> Write unit tests that assert semantic locale invariants (grouping separator presence, decimal comma/dot, currency symbol/code, sign prefix) rather than brittle exact whitespace codepoints where engines differ.
- **Zustand action object selector stability with React Compiler** -> Keep `useCurrencyActions()` returning a stable reference (selecting individual action functions or storing actions in a stable `actions` object / `useShallow` if needed) so components calling actions never re-render on state changes.
- **ESLint `func-style: "expression"`** -> Author every helper, hook, store creator, and test callback as arrow functions (`const fn = ... => ...`).
- **Dictionary growth across Phases 3-5** -> Feature-specific keys are intentionally deferred to their vertical slices; keeping `en` as the single structural source of truth ensures any future key addition immediately flags missing `ru` translations during `npm run check`.
