# Proposal

## Why

Passing `t: Translator` (often alongside `formatCalendarDate`, `formatNumber`, `formatCurrency`, or `locale`) into helper functions across 15 files (~40 signatures) creates repetitive boilerplate, forces components to thread translation and formatting dependencies manually, requires `as StaticTranslator` / `as UntypedTranslator` type casts, and repeats `createTranslator("en")` / `createTranslator("ru")` setup across tests. Calling the non-reactive imperative `t()` during render is not a safe alternative because React Compiler (`experiments.reactCompiler: true`) memoizes helper calls strictly by their explicit arguments and would serve stale translations after a locale switch.

## What Changes

- Add a pure `I18n` bundle (`{ locale, definition, t, formatters }`) and `getI18n(locale)` per-locale cache in `src/i18n/i18n.ts` (zero React or Zustand imports), including locale-aware `compareText` in `LocaleFormatters` (cached `Intl.Collator` with Hermes fallback) and deterministic ASCII key ordering in `src/i18n/format.ts`.
- Replace `src/i18n/types.ts` with structured type-only modules under `src/i18n/models/` (`locale.ts`, `translation.ts`, `format.ts`, `i18n.ts`), moving `LocaleFormatters` and format option interfaces from `src/i18n/format.ts` and `StaticTranslationKey` from `src/features/form/models/select.ts` there (updating all imports) so runtime files export zero types/interfaces. Add a direct `StaticTranslationKey` call-signature overload on `Translator` and `TranslationMessage` + `translateMessage` in `src/i18n/` so static keys and structured messages compile with zero casts outside `src/i18n/`.
- Add `src/i18n/runtime.ts` as the single minimal entry point for store-backed imperative snapshot access (`getCurrentI18n`) decoupled from React, and keep `src/i18n/hooks.ts` strictly for React hooks (`useLocale`, `useLocaleDefinition`, `useSetLocale`, `useI18n`, `useT`, `useFormatters`).
- Convert reusable localized display, summary, error formatting, and localized sorting utilities (`instrument-labels`, `cash-flow-display`, `portfolio-header`, `form-error`, `instrument-form-helpers`) into direct pure `(i18n: I18n, ...)` functions consumed via `useI18n()` in React, `getCurrentI18n()` in imperative side effects (capturing one snapshot per handler so toast templates and interpolated names share one locale), and `getI18n(locale)` in unit tests, eliminating factory proxy wrappers, redundant model interfaces, and dead exports.
- Adopt data-first patterns where translation does not belong in utilities: unify discriminated option collections (`kind: "label" | "key"`) and `FormSegmentedField` alongside `FormSelectField` in `src/features/form/`, move static option collections into feature `constants/`, centralize `getFormErrorKey` in `src/features/form/utils/form-error.ts`, break the `portfolio <-> cash-flow-editor` import cycle by moving pure cash-flow target evaluation into `src/features/portfolio/utils/cash-flow-targets.ts`, deduplicate cadence/payout/accrual/target-option helpers, fix raw `rule.id` rendering in delete references, and return `excludedSources: readonly ProjectionInstrument[]` from `computeSimulatedBalanceOnDate`.
- Replace component-local `t: Translator` helper functions and fake `use*` formatting hooks across Portfolio, Balance Override, Instrument Editor, and Cash Flow Editor components with single `useI18n()` / `useT()` subscriptions plus pure local helpers and open-gated delete dialog bodies inside mounted `<AlertDialog>` roots, eliminating `t: Translator` parameters across application code outside `src/i18n/`.
- Extract explicit reusable UI mock factories into `tests/mocks/` while removing redundant teardown from component tests.
- Document the `I18n` bundle + direct pure `(i18n: I18n, ...)` + Data-first localization convention in `AGENTS.md`.

### Out of Scope

- No changes to user-facing copy (other than displaying localized fallback names instead of raw IDs for unnamed cash-flow references in delete confirmation), translations, visual layout, or product behavior.
- No root-level `key={locale}` tree remounting or React Context i18n provider.
- No new locales, formatting rules, currency behavior, or store/database schema migrations.
- No localization logic added to `src/features/projection-engine/`, `src/database/`, or `src/store/`.

## Capabilities

### New Capabilities

<!-- None: this change extends the existing i18n capability rather than introducing a separate capability. -->

### Modified Capabilities

- `i18n`: Add pure per-locale cached `I18n` bundle (`getI18n` with `locale`, `definition`, `t`, `formatters` including `compareText`), structured `TranslationMessage` + `translateMessage`, minimal imperative runtime snapshot accessor (`getCurrentI18n` in `@/i18n/runtime`), and reactive `useI18n()` hook in `@/i18n/hooks` subscribing strictly to `locale`.

## Impact

- **i18n core**: `src/i18n/models/{locale,translation,format,i18n}.ts` (replacing `src/i18n/types.ts`), `src/i18n/translator.ts`, `src/i18n/format.ts`, `src/i18n/i18n.ts` (new), `src/i18n/runtime.ts` (new), `src/i18n/hooks.ts`, and `src/i18n/` + `tests/i18n-currency.test.ts` tests.
- **Form utilities & components**: `src/features/form/models/{form,select}.ts`, `src/features/form/utils/{select-options,form-error}.ts`, `src/features/form/components/{form-select-field,form-segmented-field,form-date-field,form-error-message}.tsx`, and co-located tests.
- **Feature utilities & components**: `src/features/portfolio/`, `src/features/instrument-editor/`, `src/features/cash-flow-editor/`, `src/features/balance-override/`, and their co-located unit/component tests.
- **Test infrastructure**: `tests/mocks/` (explicit shared UI primitive mock factories).
- **Project conventions**: `AGENTS.md` (Section 2 module, forms, and i18n boundaries).
- **Module separation**: React hooks live exclusively in `@/i18n/hooks` (`useLocale`, `useLocaleDefinition`, `useSetLocale`, `useI18n`, `useT`, `useFormatters`); imperative store-backed snapshot access lives exclusively in `@/i18n/runtime` (`getCurrentI18n`).
