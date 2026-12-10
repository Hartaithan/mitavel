# Proposal

## Why

Phase 1 items 1-3 (`setup-ui-stack`, `setup-testing`, `design-system`) established the cross-platform Expo UI stack, Jest runner, and Nocturnal Cobalt design system, but Mitavel still lacks runtime localization and multi-currency infrastructure. Before building `app-shell` (Phase 1 item 5) and Phase 2 simulation engine and persistence slices, the codebase needs typed `en` (default) and `ru` dictionaries with CLDR pluralization, `Intl` + `dayjs` formatting, a pure TypeScript extensible currency registry (`RUB`, `USD`) with a `createCurrencyConverter` abstraction, and a lightweight Zustand settings store with granular selector hooks.

## What Changes

- Add pure TypeScript extensible currency types (`src/models/currency.ts`), currency registry (`src/constants/currencies.ts` with `RUB` and `USD`, `DEFAULT_DISPLAY_CURRENCY = "RUB"`, and `DEFAULT_FX_RATES` matching canonical `1 USD = 90 RUB`), and pure FX/rounding utilities (`src/utils/currency.ts` + `src/utils/currency.test.ts`: `createCurrencyConverter(fxRates)` returning an immutable converter with `.convert(...)`, `.getRate(...)`, and `.withRate(...)`, plus `updateFxRate`, `resetFxRates`, `validateFxRateTable`, and `roundToCurrencyMinorUnits`) with zero React, Expo, Zustand, storage, Zod, or `dayjs` imports.
- Add typed keyed localization infrastructure under `src/i18n/`: locale registry (`en` default with `en-US` and `firstDayOfWeek: 0`, `ru` with `ru-RU` and `firstDayOfWeek: 1`), compile-time parity-checked `en` and `ru` dictionaries covering foundational navigation, common actions, working-draft bar, date picker placeholder, currency names, rate/period templates, mode labels, and pluralized domain counters; pure `createTranslator` using `Intl.PluralRules` and `{{param}}` interpolation; `Intl`-backed formatters (`formatCurrency`, `formatCurrencyParts`, `formatNumber`, `formatPercent`); and `dayjs`-backed strict UTC `formatCalendarDate` (`dayjs/plugin/utc`, `dayjs/plugin/customParseFormat`, `dayjs/locale/ru`) with co-located unit tests.
- Install `zustand` and add an in-memory settings store (`src/store/settings.ts` exposing `useSettingsStore` for `locale`, `displayCurrency`, `fxRates`, and actions), granular i18n selector hooks (`src/i18n/hooks.ts`: `useLocale`, `useLocaleDefinition`, `useSetLocale`, `useT`, `useFormatters`), and currency/money UI hooks (`src/hooks/use-currency.ts`: `useDisplayCurrency`, `useFxRates`, `useCurrencyActions`, `useCurrencyConverter`, and high-level `useDisplayMoney` exposing `convert`, `toDisplay`, `format`, `formatDisplay`, `formatDisplayParts` without passing `fxRates` or `displayCurrency` manually), plus cross-module integration tests in `tests/i18n-currency.test.ts`.

## Capabilities

### New Capabilities

- `i18n`: Typed `en`/`ru` localization dictionaries, CLDR pluralization via `Intl.PluralRules`, locale resolution with `en` fallback, `Intl`-based currency/number/percent formatting (including structured parts for Hero KPI rendering), `dayjs`-backed strict UTC `YYYY-MM-DD` calendar date formatting, and Zustand-backed granular React hooks.
- `currency`: Pure TypeScript extensible currency registry (`RUB`, `USD`), deterministic minor-unit rounding, editable manual FX rate table with validation, `createCurrencyConverter` abstraction for offline cross-currency conversion, and Zustand-backed currency/money UI hooks.

### Modified Capabilities

<!-- None. Existing ui-stack, testing, and design-system requirements remain unchanged; i18n-and-currency builds on top of them. -->

## Impact

- **Dependencies**: Adds `zustand` to `dependencies` in `package.json`; reuses built-in `Intl` APIs and the existing `dayjs` package.
- **Source & Tests**: Creates `src/models/currency.ts`, `src/constants/currencies.ts`, `src/utils/currency.ts`, `src/utils/currency.test.ts`, `src/i18n/{types,translator,translator.test,format,format.test,hooks,index}.ts`, `src/i18n/locales/{en,ru,index}.ts`, `src/store/settings.ts`, `src/hooks/use-currency.ts`, and `tests/i18n-currency.test.ts`.

## Out of Scope

- Persisting `locale`, `displayCurrency`, or `fxRates` to disk (`expo-sqlite/kv-store` / `window.localStorage`), Zod schema validation/migrations, and portfolio Working Draft vs Saved Baseline state (Phase 2 `portfolio-store-and-draft-state`).
- Settings screen UI (language switcher, display currency selector, manual FX rate editor UI) and JSON backup export/import (Phase 5 `app-settings-and-backup`).
- Responsive navigation shell (`app-shell`, Phase 1 item 5).
- Automatic live FX rate API feeds or external network calls (non-goal for MVP).
- Additional currencies beyond `RUB`/`USD` or languages beyond `en`/`ru` (Post-MVP).
- Feature-specific translation keys for instrument CRUD, cash flows, tax/inflation/expenses settings, and maturity planner (added in Phase 3-5 vertical slices).
- Modifying CLI-generated React Native Reusables primitives (`src/ui/text.tsx`, `src/ui/button.tsx`, `src/ui/input.tsx`, `src/ui/popover.tsx`).
