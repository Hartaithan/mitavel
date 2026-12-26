# Design

## Context

See `proposal.md` for motivation and scope. Currently:

- `src/i18n/translator.ts` and `src/i18n/format.ts` are pure TypeScript modules; `src/i18n/format.ts` also exports `LocaleFormatters` and option interfaces.
- `src/i18n/hooks.ts` mixes React hooks (`useLocale`, `useT`, `useFormatters`), per-locale `Map` caches (`translatorCache`, `formattersCache`), and store-backed imperative accessors (`getT`, `getFormatters`, `t`).
- React Compiler (`experiments.reactCompiler: true`) is enabled in `app.json`, so render-time calls must depend explicitly on reactive values; hidden reads of `useSettingsStore.getState()` inside helper functions get memoized against stale locale outputs.
- ~40 helper signatures across 15 files in `src/features/` accept `t: Translator` (often alongside `formatCalendarDate`, `formatNumber`, `formatCurrency`, or `locale`).

## Goals / Non-Goals

**Goals:**

- Eliminate `t: Translator` parameters from all application helper functions and component-local helpers outside `src/i18n/`.
- Provide one uniform, React-Compiler-safe mechanism (`I18n` + `useLocalized` / `getLocalized` / `getCurrentI18n`) for reusable localized presentation logic, formatting, and locale-aware sorting across React render, imperative side effects, and pure unit tests.
- Preserve strict layer boundaries: pure utilities and factories have zero React or Zustand imports; structured type-only modules under `src/i18n/models/` own all exported i18n types.
- Keep a single canonical entry point per layer: React hooks live exclusively in `@/i18n/hooks`, imperative store-backed accessors live exclusively in `@/i18n/runtime`, and pure bundle access lives in `@/i18n/i18n`.

**Non-Goals:**

- Replacing `useT()` / `useFormatters()` for direct inline JSX translations in components.
- Introducing a React Context provider, `key={locale}` root tree remounting, or manual per-factory caching before profiling justifies it.
- Moving localization into `src/features/projection-engine/`, `src/database/`, `src/store/`, or TanStack Query `queryFn`/`select` functions.
- Introducing a new `presentation/` feature subdirectory outside the existing `utils/` slice convention.

## Decisions

### 1. Three-Layer `src/i18n/` Architecture with Per-Locale `I18n` Cache

Split `src/i18n/` into clear responsibilities:

- **`src/i18n/models/`** (structured type-only modules, replacing `src/i18n/types.ts`):
  - `src/i18n/models/locale.ts`: `LocaleMetadata`, `Locale`, `LocaleDefinition`.
  - `src/i18n/models/translation.ts`: `PluralCategory`, `PluralForms`, `TranslationValue`, `TranslationShape`, `TranslationDictionary`, `TranslationKey`, `TranslationParams`, `StaticTranslationKey` (moved from `src/features/form/models/select.ts`), and `Translator` (an interface with a direct `(key: StaticTranslationKey): string` call-signature overload alongside the generic parameterized signature so static keys compile with zero casts).
  - `src/i18n/models/format.ts`: `CalendarDatePreset`, `FormatCurrencyOptions`, `FormattedCurrencyParts`, `FormatNumberOptions`, `FormatPercentOptions`, `LocaleFormatters` (moved from `src/i18n/format.ts`). Keep `src/i18n/format.ts` free of exported interfaces/types.
  - `src/i18n/models/i18n.ts`: `I18n` (`{ readonly locale: Locale; readonly t: Translator; readonly formatters: LocaleFormatters }`) and `LocalizedFactory<T> = (i18n: I18n) => T`.
- **`src/i18n/i18n.ts`** (pure TS, zero React/Zustand imports):
  - `getI18n(locale: Locale): I18n` caches one `I18n` bundle per `Locale` in a module `Map<Locale, I18n>`. Switching `en -> ru -> en` restores the original cached `"en"` `I18n` reference.
- **`src/i18n/runtime.ts`** (store-backed imperative layer, zero React imports, single entry point for imperative i18n API):
  - Reads `useSettingsStore.getState().locale` directly (no mirrored `currentLocale` variable or synchronization effects).
  - Exposes `getCurrentI18n()`, `getLocalized(factory)` (`factory(getCurrentI18n())`), `getT()`, `getFormatters()`, and `t`.
- **`src/i18n/hooks.ts`** (React hooks layer, hooks only):
  - Exposes `useLocale()`, `useLocaleDefinition()`, `useSetLocale()`, `useI18n()` (`getI18n(useLocale())`), `useT()`, `useFormatters()`, and `useLocalized(factory)` (`factory(useI18n())`).

**Why cache only `I18n` (not factory outputs via `WeakMap`):** Caching `I18n` per locale ensures `useI18n()` returns a stable object reference whenever `locale` is unchanged. React Compiler automatically memoizes `factory(i18n)` inside `useLocalized` for stable inputs (matching `AGENTS.md`'s rule against manual memoization without profiling proof), and `useLocalized` does not need to promise cross-call factory identity or introduce hidden cache semantics. If profiling ever proves a bailout on a heavy factory, a `WeakMap` cache can be added internally inside `useLocalized` / `getLocalized` without changing any public signature.

**Alternatives considered:**

- _Two-level `WeakMap<I18n, WeakMap<Factory, unknown>>` factory cache_: adds extra abstraction and hidden caching rules (`WeakMap` cannot even guarantee distinct references across locales for arbitrary factories), while React Compiler already memoizes `factory(useI18n())` per component. Deferred until profiling proves a need.
- _Global imperative `t()` + root `key={locale}` remount_: risks breaking Expo Router `<Stack>` navigation state, `<PortalHost />` / `<Toaster />` portals, local UI state, and parallel/isolated multi-locale tests.
- _Passing `locale: Locale` to every helper_: removes `t: Translator` but still threads a technical parameter through every call site and repeats `getTranslator(locale)` inside each helper body.
- _Per-feature bespoke hooks and caches (`useInstrumentLabels`, `useCashFlowDisplay`, ...)_: duplicates cache/hook plumbing in every feature; `useLocalized` / `getLocalized` eliminate that boilerplate completely.

### 2. Pure `create*(i18n: I18n)` Factories in Existing `utils/` Slices and Single-Snapshot Side Effects

Reusable localized presentation helpers stay in each feature's `utils/` directory as pure factories receiving `I18n` once:

- `src/features/portfolio/utils/instrument-labels.ts`: `createInstrumentLabels(i18n): InstrumentLabels` (interface in `src/features/portfolio/models/portfolio.ts`).
- `src/features/portfolio/utils/cash-flow-display.ts`: `createCashFlowDisplay(i18n): CashFlowDisplay` (interface in `src/features/portfolio/models/portfolio.ts`). Non-localized `getCashFlowTargetIssueMap` remains a plain pure function. Inside `sortRules`, pass `LOCALES[i18n.locale].tag` to `localeCompare` so ordering depends on the app locale rather than the host device locale.
- `src/features/portfolio/utils/portfolio-header.ts`: `createPortfolioHeaderFormatter(i18n): PortfolioHeaderFormatter` returning the formatter function directly (single-purpose factory, no unnecessary wrapper object).
- `src/features/form/utils/form-error.ts`: `createFormErrorFormatter(i18n): FormErrorFormatter` returning `(error: FormError) => string` directly, used by `<FormErrorMessage />` via `useLocalized(createFormErrorFormatter)`.
- `src/features/instrument-editor/utils/instrument-form-helpers.ts`: `createInstrumentFormDisplay(i18n): InstrumentFormDisplay` (for `buildTargetInstrumentOptions`, `buildCurrencyOptions`, and `buildRulesSummary`), calling `createInstrumentLabels(i18n)` directly with the same `i18n` bundle. Pure non-localized helpers (`hasLayerTwoFieldError`, `hasDependentFormError`, `getFormErrorKey`, `resolveAnchorMinDate`, `resolveMaturityMinDate`) remain plain exported functions.

**Dynamic non-locale inputs:** State unrelated to `locale` (such as `displayCurrency`, `instruments`, `counts`, `calculationAnchorDate`) is never stored inside `I18n` or closed over by a factory; it is passed as a regular argument to factory methods.

**Single-snapshot rule for imperative/deferred side effects:** Submit and deferred delete handlers (including `scheduleAfterDialogClose`, which defers via `requestAnimationFrame`) MUST NOT mix a render-captured `t` from `useT()` with `getLocalized(...)`. Instead, they capture a single snapshot inside the handler:

```ts
const i18n = getCurrentI18n();
const labels = createInstrumentLabels(i18n);
toast.success(
  i18n.t("portfolio.toast.instrumentDeleted", {
    name: labels.displayName(instrument),
  }),
);
```

This prevents mixed-language notifications when locale changes between render and deferred callback execution.

### 3. Data-First for Static Select Options and Balance Override Sources

- **Static select options (`src/features/form/`):**
  - Keep `SelectOptionItem<TValue>` for pre-labeled dynamic options (such as target instruments) and add `StaticSelectOptionItem<TValue> = { readonly value: TValue; readonly labelKey: StaticTranslationKey }` / `StaticSelectOptionCollection<TValue>` with a pure `createStaticSelectOptions(keyMap, values?)` (zero `t` or `I18n` parameters).
  - `FormSelectField` accepts either `SelectOptionCollection<TValue>` or `StaticSelectOptionCollection<TValue>` and resolves `labelKey` internally via `useT()` (`t(option.labelKey)` using the `StaticTranslationKey` overload on `Translator`) so switching locale updates both the selected trigger label and option list while keeping the selected value intact.
  - `SegmentedControl` fields (`KindSelectorField`, `DirectionField`, `ScheduleKindField`) render `{t(option.labelKey)}` directly from pure static option collections.
  - Remove `buildOptionsFromKeyMap` and the five static `build*Options(t)` wrappers (`buildInstrumentKindOptions`, `buildPayoutScheduleOptions`, `buildAccrualBasisOptions`, `buildInterestRoutingOptions`, `buildMaturityActionOptions`), replacing `buildPayoutScheduleOptions(kind, t)` with a pure `getPayoutScheduleOptions(kind)` returning static keyed options.
- **Balance override domain result (`src/features/balance-override/`):**
  - Change `ApproximateSimulatedBalanceResult` in `src/features/balance-override/models/override-balance.ts` from `excludedSourceNames: readonly string[]` to `excludedSources: readonly ProjectionInstrument[]` (preserving encounter order without duplicating instrument ids).
  - Remove `FallbackSourceNameResolver` and `fallbackSourceName` from `ComputeSimulatedBalanceParams` and `override-balance.ts`.
  - Format and deduplicate localized source names in `OverridePreviewSection` while preserving order (`Array.from(new Set(simulatedResult.excludedSources.map(labels.displayName)))`), preserving the existing behavior where multiple unnamed excluded instruments appear once rather than repeating the fallback label.

### 4. Component-Local Helpers in `*.tsx` (Rules of Hooks Safe)

Small presentation helpers local to a single component file do not need standalone module factories. Refactor them cleanly without `t: Translator`, ensuring every hook is called **unconditionally** at component top level (never inside ternaries or short-circuit branches):

- `portfolio-summary-strip.tsx`: convert `formatActiveInstrumentsSubtitle` and `formatPerCurrencyRatesSubtitle` into unconditional local hooks (`useActiveInstrumentsSubtitle`, `usePerCurrencyRatesSubtitle`) calling `useT()` / `useFormatters()`.
- `instrument-card.tsx`: remove `CardFormatContext`; use `useLocalized(createInstrumentLabels)` plus `useT()` / `useFormatters()` in unconditional local hooks (`useRateLabel`, `useFxEquivalentText`) passing `displayCurrency` directly.
- `balance-override-modal.tsx`: remove `t` from `ResolveSimulatedBalanceParams` once `computeSimulatedBalanceOnDate` returns `excludedSources`.
- `cash-flow-form-modal.tsx` / `instrument-form-modal.tsx`: convert `resolveCashFlowFormTitle` / `resolveInstrumentFormTitle` into unconditional local hooks (`useCashFlowFormTitle` / `useInstrumentFormTitle`) calling `useT()`.
- `cash-flow-form-fields.tsx` / `instrument-rules-subfields.tsx`: convert `resolveAmountLabel`, `resolveMaturityTargetOptions`, and `getEmptyMaturityTargetsHint` into unconditional local hooks calling `useT()` / `useLocalized(...)` (performing early returns after hook calls).
- `cash-flow-form-dialogs.tsx` / `instrument-form-dialogs.tsx`: convert `resolveDeleteDescription` and `buildReferenceItems` into unconditional local hooks (`useDeleteDescription(open, rule)` and `useReferenceItems(references)` with early guards after `useT()` / `useLocalized(...)`, or a dedicated `<DeleteReferencesBanner references={references} />` sub-component rendered only when `references?.hasReferences`).

### 5. Documenting the Convention in `AGENTS.md`

Update the **i18n boundary** bullet in `AGENTS.md` to codify the 3-rule project standard:

1. Domain, store, database, validation, and static option registries return raw data, `TranslationKey`, or `FormError` (zero translation calls).
2. Direct inline component text and tiny component-local helpers use `useT()`, `useFormatters()`, or `useI18n()`.
3. Reusable/composite localized formatting and localized sorting live in pure module-level `create*(i18n: I18n)` factories in each feature's `utils/` slice, consumed via `useLocalized(create*)` in React, `getCurrentI18n()` / `getLocalized(create*)` in imperative side effects (capturing a single `I18n` snapshot per handler when combining templates with factory output), and `create*(getI18n(locale))` in tests. Factories must be pure, stateless, and free of React hooks.

## Risks / Trade-offs

- **No manual factory reference cache by default** -> `useLocalized(factory)` delegates memoization to React Compiler (`factory(useI18n())`). Mitigation: keep factories lightweight (plain objects of closures), pass module-level factory functions, and add an internal `WeakMap` cache only if profiling ever proves a React Compiler bailout.
- **Mixed-language deferred notifications** -> Mixing render-time `useT()` with handler-time `getLocalized(...)` across `requestAnimationFrame` could produce bilingual toasts if locale changes mid-flight. Mitigation: enforce single-snapshot `const i18n = getCurrentI18n()` inside submit/delete handlers and cover with a regression test.
- **Conditional local hook invocation** -> Replacing conditional helpers like `references?.hasReferences ? buildReferenceItems(...) : []` naively with hooks would violate Rules of Hooks. Mitigation: call local hooks unconditionally (guards after hooks) or extract a conditionally rendered sub-component.
- **Incremental migration leaves old and new styles coexisting briefly** -> Mitigation: keep existing React hook exports in `src/i18n/hooks.ts` intact and migrate imperative callers to `src/i18n/runtime.ts` upfront so every atomic task leaves `npm run check` and `npm test` green; finish with a codebase-wide verification that zero application files outside `src/i18n/` accept `t: Translator`.
- **Reanimated UI-thread worklets (future charts)** -> `useLocalized` / `Intl` / `dayjs` run on the JS thread only; chart labels remain prepared on the JS thread before passing to worklets.

## Migration Plan

1. Introduce `src/i18n/models/{locale,translation,format,i18n}.ts` (replacing `src/i18n/types.ts` with an overloaded `Translator` for `StaticTranslationKey`), `src/i18n/i18n.ts`, `src/i18n/runtime.ts`, updated `src/i18n/format.ts`, and hooks-only `src/i18n/hooks.ts` with unit tests proving `en -> ru -> en` caching, store isolation, static-key type safety, import boundaries, and imperative snapshot consistency.
2. Migrate `src/features/form/` (`select-options`, `FormSelectField`, `form-error`, `FormErrorMessage`).
3. Migrate `src/features/portfolio/` (`instrument-labels`, `cash-flow-display`, `portfolio-header`, and portfolio components).
4. Migrate `src/features/balance-override/` (`override-balance` domain return type + deduplicated preview/modal components).
5. Migrate `src/features/instrument-editor/` and `src/features/cash-flow-editor/` utilities, unconditional hooks, and single-snapshot toast handlers.
6. Remove transitional legacy exports and verify zero `t: Translator` parameters remain in `src/` outside `src/i18n/` alongside full `npm run check` and `npm test`.
