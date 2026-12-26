# Design

## Context

See `proposal.md` for motivation and scope. Prior to this change:

- `src/i18n/translator.ts` and `src/i18n/format.ts` were pure TypeScript modules, while `src/i18n/format.ts` also exported `LocaleFormatters` and option interfaces.
- `src/i18n/hooks.ts` mixed React hooks, per-locale `Map` caches, and store-backed imperative accessors (`getT`, `getFormatters`, `t`).
- React Compiler (`experiments.reactCompiler: true`) is enabled in `app.json`, so render-time calls must depend explicitly on reactive values; hidden reads of `useSettingsStore.getState()` inside helper functions get memoized against stale locale outputs.
- ~40 helper signatures across 15 files in `src/features/` accepted `t: Translator` alongside `formatCalendarDate`, `formatNumber`, `formatCurrency`, or `locale`.

An initial factory-based pass (`create*(i18n)` + `useLocalized` / `getLocalized`) eliminated scattered `t: Translator` parameters but revealed structural friction under `AGENTS.md` conventions: triple signature duplication (private `resolve*(..., i18n)` helpers -> proxy object wrapper -> manual model interface in `models/*.ts`), 4 unused factory methods, 4 unused imperative exports in `runtime.ts` (including non-reactive `t`), fake local `use*` formatting hooks, a `portfolio <-> cash-flow-editor` import cycle, remaining `as UntypedTranslator` in `form-error.ts`, duplicated `SegmentedControl` glue, and heavy inline Jest mocks. Section 6 consolidates the architecture directly around the cached `I18n` bundle without the factory layer.

## Goals / Non-Goals

**Goals:**

- Eliminate `t: Translator` and scattered formatter parameters from all application helper functions and component-local helpers outside `src/i18n/`.
- Provide one uniform, React-Compiler-safe mechanism (cached `I18n` bundle + direct pure `(i18n: I18n, ...)` functions) across React render (`useI18n()`), imperative side effects (`getCurrentI18n()`), and pure unit tests (`getI18n(locale)`).
- Keep a single canonical entry point per layer: React hooks live exclusively in `@/i18n/hooks`, imperative store-backed snapshot access lives exclusively in `@/i18n/runtime` (`getCurrentI18n`), and pure bundle access lives in `@/i18n/i18n`.
- Keep strict acyclic feature boundaries (breaking `portfolio <-> cash-flow-editor`) and preserve pure-module import boundaries.
- Encapsulate the single `TranslationMessage` bridge inside `src/i18n/translator.ts` so zero `Translator` casts exist outside `src/i18n/`.

**Non-Goals:**

- Replacing `useT()` / `useFormatters()` for direct inline JSX translations in components when the full `I18n` bundle is not needed.
- Introducing a React Context provider or `key={locale}` root tree remounting.
- Moving localization into `src/features/projection-engine/`, `src/database/`, `src/store/`, or TanStack Query `queryFn`/`select` functions.
- Introducing a speculative shared-display directory before additional screen features (`Overview`, `Maturities`) require it.
- Rewriting form validators to tagged date parameter objects when `isDateParamKey` already serves existing validation keys cleanly.

## Decisions

### 1. Three-Layer `src/i18n/` Architecture with Self-Contained `I18n` Bundle

Split `src/i18n/` into clear responsibilities:

- **`src/i18n/models/`** (structured type-only modules, replacing `src/i18n/types.ts`):
  - `src/i18n/models/locale.ts`: `LocaleMetadata`, `Locale`, `LocaleDefinition`.
  - `src/i18n/models/translation.ts`: `PluralCategory`, `PluralForms`, `TranslationValue`, `TranslationShape`, `TranslationDictionary`, `TranslationKey`, `TranslationParams`, `StaticTranslationKey`, `TranslationParamValue`, `TranslationParamMap`, `TranslationParamFormatter`, `TranslationMessage`, and `Translator` (with a direct `(key: StaticTranslationKey): string` call-signature overload alongside the generic parameterized signature).
  - `src/i18n/models/format.ts`: `CalendarDatePreset`, `FormatCurrencyOptions`, `FormattedCurrencyParts`, `FormatNumberOptions`, `FormatPercentOptions`, and `LocaleFormatters` (including `compareText: (left: string, right: string) => number`). Keep `src/i18n/format.ts` free of exported interfaces/types and sort `Intl.NumberFormatOptions` cache keys deterministically via `compareIds`.
  - `src/i18n/models/i18n.ts`: `I18n` (`{ readonly locale: Locale; readonly definition: LocaleDefinition; readonly t: Translator; readonly formatters: LocaleFormatters }`).
- **`src/i18n/translator.ts`**: exposes `createTranslator`, `selectPluralForm`, `interpolate`, and `translateMessage(t, message, formatParam?)` encapsulating the single `UntypedTranslator` cast inside `src/i18n/`.
- **`src/i18n/i18n.ts`** (pure TS, zero React/Zustand imports):
  - `getI18n(locale: Locale): I18n` caches one `I18n` bundle per `Locale` in a module `Map<Locale, I18n>`. Switching `en -> ru -> en` restores the original cached `"en"` `I18n` reference.
- **`src/i18n/runtime.ts`** (store-backed imperative layer, zero React imports):
  - Exposes only `getCurrentI18n()` reading `useSettingsStore.getState().locale` directly. Removing unused `t`, `getT`, `getFormatters`, and `getLocalized` eliminates the non-reactive `t()` JSX auto-import footgun and forces every imperative handler to capture one coherent `I18n` snapshot.
- **`src/i18n/hooks.ts`** (React hooks layer, hooks only):
  - Exposes `useLocale()`, `useLocaleDefinition()`, `useSetLocale()`, `useI18n()` (`getI18n(useLocale())`), `useT()`, and `useFormatters()`.

**Why direct `(i18n: I18n, ...)` functions over `create*(i18n)` factories + `useLocalized`:** Once `I18n` bundles `locale`, `definition`, `t`, and `formatters` into one per-locale cached reference, passing `i18n` as a single readonly context argument (matching `AGENTS.md`'s `AggregationContext` convention) removes factory proxy wrappers, eliminates 5 manually duplicated model interfaces, makes dead-code detection automatic per function, avoids per-mount closure allocations, and uses the exact same call syntax across React (`useI18n()`), imperative handlers (`getCurrentI18n()`), local `.tsx` helpers, and tests (`getI18n(locale)`).

### 2. Direct Pure `(i18n: I18n, ...)` Display Helpers and Acyclic Feature Boundaries

- **`src/features/portfolio/constants/cash-flow.ts`**: single source of truth for `CADENCE_LABEL_KEYS` shared by `cash-flow-display.ts` and `cash-flow-editor/constants/cash-flow-form.ts`.
- **`src/features/portfolio/models/portfolio.ts`**: owns `CashFlowTargetIssueKind` and `GetEligibleCashFlowTargetsParams` (moved out of `cash-flow-editor`), with zero imports from `cash-flow-editor`.
- **`src/features/portfolio/utils/cash-flow-targets.ts`**: owns pure domain cash-flow target evaluation (`hasDirectionCapability`, `evaluateCashFlowTarget`, `isInstrumentEligibleForCashFlow`, `getEligibleCashFlowTargets`, `hasAnyEligibleCashFlowTarget`, `getCashFlowTargetIssueMap`), breaking the `portfolio <-> cash-flow-editor` import cycle.
- **`src/features/portfolio/utils/instrument-labels.ts`**: exports direct pure functions (`formatInstrumentDisplayName`, `formatInstrumentOptionLabel`, `buildInstrumentSelectOptions`, `formatInstrumentBadgeLabel`, `formatInstrumentLifecycleLabel`, `formatInstrumentRoutingLabel`, `formatPayoutScheduleLabel`, `formatAccrualBasisLabel`, `formatInstrumentScheduleSummary`), reused by Portfolio, Balance Override, Instrument Editor (including rules summary), and Cash Flow Editor.
- **`src/features/portfolio/utils/cash-flow-display.ts`**: exports direct pure functions (`formatCashFlowDisplayName`, `formatCashFlowScheduleSummary`, `formatCashFlowSignedAmount`, `formatCashFlowTargetIssueLabel`, `sortCashFlowRules`), precomputing sort keys in $O(N)$ and comparing text via `i18n.formatters.compareText` (zero `LOCALES` import).
- **`src/features/portfolio/utils/portfolio-header.ts`**: exports `formatPortfolioHeaderSubtitle(i18n, totalCount, counts, ruleCount)`.
- **`src/features/form/utils/form-error.ts`**: exports `formatFormError(i18n, error)` (using `translateMessage` with zero casts) and unified `getFormErrorKey(error)` (using `compareIds`), consumed by `<FormErrorMessage />` via `useI18n()` and by both editor error banners.
- **`src/features/instrument-editor/utils/instrument-form-helpers.ts`**: removes dead `buildCurrencyOptions`, duplicated `getFormErrorKey`, duplicated `buildTargetInstrumentOptions`, and `createInstrumentFormDisplay`; exports `formatInstrumentRulesSummary(i18n, draft, instruments)` reusing `formatPayoutScheduleLabel` and `formatAccrualBasisLabel` from `instrument-labels.ts`.

**Single-snapshot rule for imperative/deferred side effects:** Submit and deferred delete handlers capture one snapshot inside the handler:

```ts
const i18n = getCurrentI18n();
toast.success(
  i18n.t("portfolio.toast.instrumentDeleted", {
    name: formatInstrumentDisplayName(i18n, instrument),
  }),
);
```

### 3. Data-First Form Options, `FormSegmentedField`, and Balance Override Sources

- **Unified discriminated option collections (`src/features/form/`):**
  - Define `KeyedOptionItem`, generic `OptionCollection<TItem extends KeyedOptionItem>`, `SelectOptionInput<TValue>`, and discriminated `SelectOptionItem<TValue>` (`kind: "label"`) / `StaticSelectOptionItem<TValue>` (`kind: "key"`).
  - `FormSelectField` and new `FormSegmentedField` both accept `FormSelectOptionCollection<TValue>`, resolve labels via `item.kind === "key" ? t(item.labelKey) : item.label`, and emit typed `TValue` on selection.
  - Store static `*_OPTIONS` collections in each feature's `constants/` module (`constants/instrument-form.ts` and `constants/cash-flow-form.ts`), removing redundant `ALL_PAYOUT_KINDS`, `SAVINGS_PAYOUT_KINDS`, `STATIC_PAYOUT_SUMMARY_KEYS`, `ACCRUAL_SUMMARY_KEYS`, and `CADENCE_OPTION_KEYS`.
  - `FormDateField` subscribes once via `useI18n()` (`t`, `formatters`, `definition`).
- **Balance override domain result (`src/features/balance-override/`):**
  - `ApproximateSimulatedBalanceResult` returns `excludedSources: readonly ProjectionInstrument[]`; `OverridePreviewSection` formats and deduplicates names via `formatInstrumentDisplayName(i18n, source)`.

### 4. Pure Component-Local Helpers and Open-Gated Delete Dialog Bodies

- Keep a single `useI18n()` (or `useT()`) subscription per component and pass `i18n` (or `t`) to small file-private pure formatting helpers (`formatRateLabel`, `formatFxEquivalentText`, `formatMonthlyYieldText`, `formatActiveInstrumentsSubtitle`, `formatPerCurrencyRatesSubtitle`, `formatInstrumentFormTitle`, `formatCashFlowFormTitle`, `formatAmountLabel`, `resolveMaturityTargetOptions`, `getEmptyMaturityTargetsHint`, `buildReferenceItems`). This eliminates fake `use*` hooks and Rules-of-Hooks workarounds like `useDeleteDescription(open, rule)`.
- In `DeleteCashFlowDialog` and `DeleteInstrumentDialog`, keep the `<AlertDialog open={isOpen} onOpenChange={...}>` root mounted (preserving Radix focus restoration on web and `AlertDialogBackHandler` on Android) while mounting `<DeleteCashFlowDialogBody />` / `<DeleteInstrumentDialogBody />` strictly when `isOpen` is true. Format unnamed cash-flow references in `DeleteInstrumentDialogBody` with `formatCashFlowDisplayName(i18n, rule)` instead of raw `rule.id`.

### 5. Explicit Test Mock Factories

- Extract explicit, opt-in UI mock factories into `tests/mocks/` (`rn-primitives.tsx`, `sheet-modal.tsx`, `uniwind.ts`) without adding global `Proxy` mocks to `tests/setup.ts`, and remove redundant manual `cleanup()`, `setLocale("en")`, and `jest.clearAllMocks()` calls already handled by `tests/setup.ts` and `jest.config.js`.

### 6. Documenting the Convention in `AGENTS.md`

Update the **i18n boundary** and **Forms** bullets in `AGENTS.md` to codify the simplified 3-rule project standard (domain returns data/keys/`FormError`; inline component text and tiny local helpers use `useT()` / `useFormatters()` / `useI18n()`; reusable localized display/sorting helpers live in feature `utils/` as direct pure `(i18n: I18n, ...)` functions consumed via `useI18n()`, `getCurrentI18n()`, and `getI18n(locale)`).

## Risks / Trade-offs

- **One explicit `i18n` argument at pure helper call sites** -> Trades `labels.displayName(x)` shorthand for eliminating `useLocalized`, proxy wrappers, 5 model interfaces, and dead method bags while keeping identical React Compiler tracking.
- **Explicit `jest.mock(...)` imports from `tests/mocks/`** -> Keeps 3-5 clear mock lines per modal test instead of hidden global mocks in `tests/setup.ts`, preserving integration contract visibility.
- **`AlertDialog` root stays mounted while body is open-gated** -> Keeps focus restoration on web and Android back handling intact while preventing closed dialogs from subscribing to `useWorkingDraft()` or formatting dummy empty strings.
- **Reanimated UI-thread worklets (future charts)** -> `I18n` / `Intl` / `dayjs` run on the JS thread only; chart labels remain prepared on the JS thread before passing to worklets.

## Migration Plan

1. Initial migration (Sections 1-5, completed): introduced `src/i18n/models/`, `src/i18n/i18n.ts`, `src/i18n/runtime.ts`, static select options, data-first `override-balance`, and removed legacy `t: Translator` signatures.
2. Architectural cleanliness consolidation (Section 6): enrich `I18n` (`definition`, `compareText`, `TranslationMessage`/`translateMessage`), minimize `runtime.ts` to `getCurrentI18n()`, unify discriminated form options + `FormSegmentedField`, break `portfolio <-> cash-flow-editor` cycle, replace `create*` factories and fake `use*` hooks with direct pure `(i18n: I18n, ...)` functions and open-gated delete dialog bodies, and extract explicit `tests/mocks/` factories.
