# Mitavel - Project Agent Guide

## 1. Repository & Project Structure

```text
mitavel/
+-- assets/                     # static assets (@/assets/*)
+-- design/
|   +-- DESIGN.md               # design system (tokens, typography, charts, responsive rules)
|   +-- mockups/                # current screen mockups grouped by area
+-- docs/                       # high-level product, architecture, and roadmap docs
+-- openspec/                   # config.yaml, specs/ (source of truth), changes/
+-- src/                        # source root (@/*)
|   +-- app/                    # Expo Router thin routes (compose features, no domain logic)
|   +-- components/             # shared app-level composite components
|   +-- constants/              # shared cross-feature constants
|   +-- database/               # Read layer: disposable SQLite + Drizzle (sqlite-proxy), zero React/Zustand/store imports
|   +-- features/               # feature-based domain modules
|   |   +-- projection-engine/  # pure TS core (zero React, Expo, Drizzle, or storage imports)
|   |   +-- read-model/         # ProjectionCoordinator, TanStack Query read hooks, O(M) runtime modifiers
|   |   +-- <feature>/          # internal slices as needed: components/, constants/, hooks/,
|   |                           # models/, schema/, utils/, co-located *.test.ts
|   +-- hooks/                  # shared reusable React hooks (use-*.ts)
|   +-- i18n/                   # localization setup and locale dictionaries
|   +-- models/                 # shared cross-feature TypeScript types
|   +-- providers/              # app-level React providers (QueryProvider, ReadModelProvider)
|   +-- store/                  # Write layer: Zustand stores, Zod schemas/migrations, sync storage (zero database/Drizzle imports)
|   +-- ui/                     # React Native Reusables / Uniwind UI primitives
|   +-- utils/                  # shared pure utilities + co-located *.test.ts
|   +-- global.css              # Uniwind global stylesheet
+-- tests/                      # shared test setup, fixtures, mocks, integration tests
```

## 2. Code Style & Architecture Conventions

### Files, Modules & Boundaries

- Use `kebab-case` for files/directories under `src/` and `tests/` (except Expo Router `_layout.tsx`, `[id].tsx`, `+not-found.tsx`, `(tabs)`).
- Name files after their actual responsibility: reserve `models/*.ts` for type-only modules; never name a file `types.ts` or put runtime functions/factories in `models/*.ts` (use a descriptive name like `sync-storage-core.ts`).
- Co-locate unit tests (`*.test.ts`) next to source files; place integration tests and anonymized canonical fixtures under `tests/`.
- Import leaf files directly via `@/*` (`./src/*`) and `@/assets/*`; skip barrel `index.ts` files (except locale registries).
- Split files by responsibility (e.g. validation, predicates, execution) into sibling files once a module grows past ~250-300 lines.
- Keep `src/features/projection-engine/` (and pure modules in `src/utils/` and `src/i18n/` except `runtime.ts` and `hooks.ts`) strictly pure TypeScript with zero React, Expo, Zustand, or storage imports.
- Keep `src/providers/` strictly for React providers (no utilities, hooks, or non-React singletons like `QueryClient`) and compose all app-level providers inside `src/providers/root.tsx` so `src/app/_layout.tsx` renders only `<RootProvider>`.
- Organize every feature under `src/features/<feature>/` into slice subdirectories (`components/`, `constants/`, `hooks/`, `models/`, `utils/`, etc.) with no loose source files in the feature root.
- Keep `src/app/` routes thin (compose feature components + `useT()`, zero domain logic); install `src/ui/` primitives via `@react-native-reusables/cli` and leave CLI-generated files untouched until customized.

### Types, Functions & Clean Code

- Use `const` arrow functions and named exports everywhere (`export default` only in `src/app/` routes/layouts).
- Never export `interface`s or `type`s from runtime files: keep file-local `*Params`, `*Props`, `*Options`, `*Deps`, union branches, and helper result types private (non-exported) directly above the function or component that uses them (never dumped in one top-of-file block), and move every type that genuinely needs to be shared across files into `models/*.ts`.
- Extract named `interface`s for every object shape, function parameter object, and union branch, and named `type` aliases for unions (discriminated via `kind`/`outcome`); write zero inline object or union types in signatures or bodies.
- Default to `readonly` on fields, arrays, maps, and sets; prefix intentionally mutable internal state with `Mutable*`/`Internal*` and never expose it outside module boundaries.
- Keep functions short (~40 lines max, single responsibility): extract each branch or multi-step phase into a focused named helper instead of writing long orchestrator functions.
- Avoid parameter-bag bloat and prop-drilling across internal helpers: keep helper signatures to 1-3 arguments; when multiple helpers share the same inputs, build one readonly context interface (e.g. `AggregationContext`) and pass it directly instead of creating repetitive per-function `*Params` wrappers, and bind repeated call-site dependencies into a small closure (e.g. `createDisplaySummer(ctx, byCurrency)`).
- Keep ternaries short and simple; never write multi-line or nested ternaries (e.g. conditional `t(...)` / `.map(...)` expressions) or long multi-clause boolean chains - extract a focused named helper with explicit `if` / early returns (`is*` guards, `assert*` validators throwing `RangeError`, lookup maps) instead.
- Keep single-statement early returns (`if (state.unavailable) return true;`) and single-expression arrow functions (`setItem: (key, value) => storage.setItem(key, value)`) on one line whenever they fit cleanly instead of wrapping them in multi-line blocks.
- In JSX/React: extract reusable markup into a named component (never store JSX blocks in local variables like `const component = (...)`), and use `{condition && <El />}` with an explicit boolean condition instead of `{condition ? <El /> : null}`.

### React Compiler, Styling, Forms, Modals & i18n Boundaries

- **React Compiler (`experiments.reactCompiler: true`)**: do not write manual `useMemo` or `useCallback` by default; React Compiler memoizes values, callbacks, and JSX automatically. Only add manual memoization when profiling proves a bailout on a heavy calculation or an external RN/UI library requires reference stability. Never read or write `ref.current` during render, and never use `useMemo` with dummy dependencies (e.g. `void locale`) to hide impure reads.
- **Uniwind platform variants & styling**: use Uniwind platform variants (`web:`, `native:`, `ios:`, `android:`) inside `className` instead of `Platform.select` / `Platform.OS` conditionals for styles, and wrap third-party RN components with `withUniwind` (or `asChild`) instead of static inline `style` objects. Keep state marker classes (`group`, `peer`) unprefixed so `group-*` / `peer-*` selectors match. Reserve `Platform.select` / `Platform.OS` strictly for non-style behavior, platform-specific components, and non-CSS props (including native-only `placeholderTextColorClassName`, since any non-empty string on web triggers Uniwind's `accentColor` warning; web `TextInput` placeholder color is defined via `--placeholderTextColor` in `src/global.css`).
- **i18n boundary**:
  1. Domain, store, database, validation, and static option registries (`utils/`, `projection-engine/`, `store/*-form-store.ts`, `constants/`) return raw data, `TranslationKey`, or `FormError` with zero translation calls.
  2. Direct inline component text and tiny component-local helpers use a single `useT()`, `useFormatters()`, or `useI18n()` subscription in the component (passing `i18n` or `t` to small pure file-private helpers instead of turning pure formatters into custom `use*` hooks) so React Compiler tracks reactivity cleanly.
  3. Reusable/composite localized formatting and localized sorting live as direct pure `(i18n: I18n, ...)` functions in each feature's `utils/` slice, consumed via `useI18n()` in React, `getCurrentI18n()` in imperative side effects (capturing one `I18n` snapshot per handler when combining templates with helper output), and `getI18n(locale)` in tests.
- **Forms & local Zustand stores**: build forms on `src/features/form/` (`FormTextField`, `FormSelectField`, `FormSegmentedField`, `FormDateField`, `FormSwitchField`, `FormErrorMessage`), a flat `*Draft` input state, and a headless local Zustand `createStore` (`create*FormStore`). In components, subscribe only with primitive selectors (`useStore(store, (s) => s.draft.field)`) or `useShallow` when reading multiple fields - never return a fresh object literal from a selector directly.
- **Modal lifecycle & portal boundary**: use mount-per-session (mount the modal body/session only while open, keyed by entity or session id) instead of keeping hidden modals mounted and resetting state via `useEffect` + `useRef` hacks. On native, `@rn-primitives/portal` renders `*Content` under the root `<PortalHost />` without inheriting React contexts declared below it: place local `*FormStoreProvider` (along with any confirmation `AlertDialog`s that consume that context) inside `*Content`, never wrapping `SheetModal`/`Dialog` from outside. When `SheetModal` needs `onRequestClose` tied to the store, instantiate `store` in the session component, pass `store` to `*FormStoreProvider` inside `*Content`, and read `store.getState()` in `onRequestClose`.

## 3. OpenSpec + `design/` Workflow

- `openspec/specs/` is the source of truth for implemented behavior; `docs/` holds high-level product/architecture/roadmap context; `design/` holds visual tokens and mockups.
- UI changes follow this loop:
  1. `openspec-propose` - draft `proposal.md` and `specs/` (behavior, invariants, edge cases only).
  2. `design/mockups/<area>/` - build or update mockups from the draft specs and `design/DESIGN.md` (updating `design/DESIGN.md` if new tokens or patterns emerge).
  3. `openspec-update-change` - sync behavior discoveries back into `specs/`, reference `design/DESIGN.md` and exact `design/mockups/<area>/` paths in `design.md`, and finalize `tasks.md`.
  4. `openspec-apply-change` - implement tasks against agreed `specs/`, `design.md`, and mockups.
  5. `openspec-archive-change` - merge delta specs into `openspec/specs/` and archive the change.
- Keep `design/mockups/` clean: overwrite current mockups per area rather than keeping `v1`/`v2`/`final` copies (git preserves history).
- Never put colors, spacing, or pixel layout details into `openspec/specs/`.
- Whenever user-requested edits or implementation changes diverge from active OpenSpec artifacts (`proposal.md`, `specs/`, `design.md`, `tasks.md`) or project docs (`docs/`, `design/`), synchronize those documents immediately in the same turn.

## 4. Task-per-Commit Discipline

- During `openspec-apply-change`, implement one atomic task (or commit-sized task group) from `tasks.md` at a time unless asked to batch tasks.
- After each task: run `npm run check` and relevant unit tests, mark the task complete in `tasks.md`, summarize what changed, and propose a one-line commit message so the user can commit cleanly before the next task.
