# Proposal

## Why

Passing `t: Translator` (often alongside `formatCalendarDate`, `formatNumber`, `formatCurrency`, or `locale`) into helper functions across 15 files (~40 signatures) creates repetitive boilerplate, forces components to thread translation and formatting dependencies manually, requires `as StaticTranslator` / `as UntypedTranslator` type casts, and repeats `createTranslator("en")` / `createTranslator("ru")` setup across tests. Calling the non-reactive imperative `t()` during render is not a safe alternative because React Compiler (`experiments.reactCompiler: true`) memoizes helper calls strictly by their explicit arguments and would serve stale translations after a locale switch.

## What Changes

- Add a pure `I18n` bundle (`{ locale, t, formatters }`), `getI18n(locale)` per-locale cache, and `translateStaticKey` helper in `src/i18n/i18n.ts` (zero React or Zustand imports).
- Move `LocaleFormatters` and format option interfaces from `src/i18n/format.ts` and existing `StaticTranslationKey` from `src/features/form/models/select.ts` into `src/i18n/types.ts` (updating all imports) so `src/i18n/types.ts` remains the single source of truth for i18n types with no type exports from runtime files.
- Add `src/i18n/runtime.ts` exposing store-backed imperative accessors (`getCurrentI18n`, `getLocalized`, `t`, `getT`, `getFormatters`) decoupled from React, while keeping existing `src/i18n/hooks.ts` exports backwards-compatible.
- Add `useI18n()` and `useLocalized(factory)` hooks to `src/i18n/hooks.ts` that subscribe strictly to `locale` in `useSettingsStore`, passing the cached per-locale `I18n` bundle explicitly so React Compiler tracks locale reactivity without manual factory caches.
- Convert reusable localized display, summary, error formatting, and localized sorting utilities (`instrument-labels`, `cash-flow-display`, `portfolio-header`, `form-error`, `instrument-form-helpers`) into pure `create*(i18n: I18n)` factories consumed via `useLocalized(...)` in React, `getCurrentI18n()` / `getLocalized(...)` in side effects (using one snapshot per handler so toast templates and interpolated names share one locale), and `create*(getI18n(locale))` in unit tests.
- Adopt data-first patterns where translation does not belong in utilities: pass static key-based options to form controls (removing `buildOptionsFromKeyMap` and `t: Translator` option builders) and return `excludedSources: readonly ProjectionInstrument[]` from `computeSimulatedBalanceOnDate` instead of accepting a `fallbackSourceName` translator callback (preserving display-name deduplication in the UI layer).
- Replace component-local `t: Translator` helper functions across Portfolio, Balance Override, Instrument Editor, and Cash Flow Editor components with unconditional local hooks, sub-components, or localized factories, eliminating `t: Translator` parameters across application code outside `src/i18n/`.
- Document the `I18n` factory + `useLocalized` / `getLocalized` + Data-first localization convention in `AGENTS.md`.

### Out of Scope

- No changes to user-facing copy, translations, visual layout, or product behavior.
- No root-level `key={locale}` tree remounting or React Context i18n provider.
- No new locales, formatting rules, currency behavior, or store/database schema migrations.
- No localization logic added to `src/features/projection-engine/`, `src/database/`, or `src/store/`.

## Capabilities

### New Capabilities

<!-- None: this change extends the existing i18n capability rather than introducing a separate capability. -->

### Modified Capabilities

- `i18n`: Add pure per-locale cached `I18n` bundle (`getI18n`), separate store-backed imperative runtime accessors (`getCurrentI18n`, `getLocalized`, `t`, `getT`, `getFormatters`) from React hooks, and expose reactive `useI18n()` and `useLocalized(factory)` hooks subscribing strictly to `locale`.

## Impact

- **i18n core**: `src/i18n/types.ts`, `src/i18n/format.ts`, `src/i18n/i18n.ts` (new), `src/i18n/runtime.ts` (new), `src/i18n/hooks.ts`, and `src/i18n/` + `tests/i18n-currency.test.ts` tests.
- **Form utilities & components**: `src/features/form/models/select.ts`, `src/features/form/utils/select-options.ts`, `src/features/form/utils/form-error.ts`, `src/features/form/components/form-select-field.tsx`, `src/features/form/components/form-error-message.tsx`, and co-located tests.
- **Feature utilities & components**: `src/features/portfolio/`, `src/features/instrument-editor/`, `src/features/cash-flow-editor/`, `src/features/balance-override/`, and their co-located unit/component tests.
- **Project conventions**: `AGENTS.md` (Section 2 i18n boundary).
- **Compatibility**: Existing `useLocale`, `useLocaleDefinition`, `useSetLocale`, `useT`, `useFormatters`, `getT`, `getFormatters`, and `t` exports from `@/i18n/hooks` remain available and backwards-compatible.
