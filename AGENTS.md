# Mitavel - Project Agent Guide

## 1. Repository & Layer Boundaries

- `design/`: `DESIGN.md` tokens/patterns, `tokens.css`, and current `mockups/<area>/` (overwrite per area, no `v1`/`v2` copies).
- `docs/`: high-level product, architecture, roadmap, and on-demand `docs/code-style.md` examples.
- `openspec/`: `config.yaml`, `specs/` (source of truth for behavior), `changes/`.
- `src/` (`@/*`) & `assets/` (`@/assets/*`):
  - `src/app/`: thin Expo Router routes/layouts (`export default` only here; compose features + `useT()`, zero domain logic); `_layout.tsx` renders only `<RootProvider>`.
  - `src/providers/`: React providers only (no utils/hooks/non-React singletons like `QueryClient`); compose all app providers in `src/providers/root.tsx`.
  - `src/database/`: Read layer (disposable SQLite + Drizzle `sqlite-proxy`), zero React/Zustand/`store` imports.
  - `src/store/`: Write layer (Zustand stores, Zod schemas/migrations, sync storage), zero `database`/Drizzle imports.
  - `src/features/projection-engine/`: strictly pure TS core (zero React, Expo, Zustand, Drizzle, or storage imports). Pure modules in `src/utils/` and `src/i18n/` (except `runtime.ts`, `hooks.ts`) follow the same purity rule.
  - `src/features/read-model/`: `ProjectionCoordinator`, TanStack Query read hooks, O(M) runtime modifiers.
  - `src/features/<feature>/`: organize into slice subdirs (`components/`, `constants/`, `hooks/`, `models/`, `schema/`, `utils/`, co-located `*.test.ts`), no loose files in feature root.
  - `src/ui/`: React Native Reusables / Uniwind primitives installed via `@react-native-reusables/cli`; leave CLI-generated files untouched until customized, except canonicalizing/auto-fixing Tailwind classes (existing ESLint overrides for `src/ui/` remain).
  - `src/components/`, `src/constants/`, `src/hooks/` (`use-*.ts`), `src/i18n/`, `src/models/`, `src/utils/`, `src/global.css`.
- `tests/`: shared test setup, fixtures, mocks, and integration tests (unit tests `*.test.ts` co-located next to source).

## 2. Code Style & Clean-Code Rules

Open the matching section of `docs/code-style.md` on demand when refactoring screens/forms (`#decomposition`), changing component APIs (`#props-and-contracts`), tuning state/render/sorting (`#state-and-render-cost`), simplifying branching (`#conditions`), or structuring styles/tokens (`#styling`). Do not load the whole file by default.

### Modules, Types & Exports

- Use `kebab-case` under `src/` and `tests/` (except Expo Router special files). Import leaf files directly via `@/*`; skip barrel `index.ts` (except locale registries).
- Name files by responsibility; reserve `models/*.ts` for type-only modules (never `types.ts`, never runtime code in `models/*.ts`).
- Use `const` arrow functions and named exports everywhere (`export default` only in `src/app/`).
- Never export `interface`/`type` from runtime files: keep file-local `*Props`/`*Params`/`*Options`/union branches private directly above the function/component that uses them; move genuinely shared types to `models/*.ts`.
- Extract named `interface`s for every object shape/parameter/union branch and named `type` aliases for unions (`kind`/`outcome`); zero inline object or union types. Default to `readonly` (prefix intentionally mutable internal state with `Mutable*`/`Internal*`, never expose it). Use `PropsWithChildren` (or `extends PropsWithChildren`) instead of declaring `children?: ReactNode` manually, and pass a single JSX slot as `children` rather than a named JSX prop (e.g. `trigger={...}`).

### Decomposition, Contracts & Clean Code

- **Anti-formal decomposition**: splitting code must remove complexity, not relocate it. Before extracting, verify which decision is now made in one place, what data no longer needs to be assembled or passed, and what became simpler at the call site. Line-count guidelines (~40 lines/function, ~250-300 lines/file) are signals, not targets - never dump everything into a catch-all `build*Presentation` bag. Keep row-only formatting in the row, shared calculations at the nearest common owner, and domain math outside JSX.
- **Clean contracts**: keep internal helpers to 1-3 args (use a shared readonly context or small closure when repeated). Never wrap unrelated props into a fresh object (e.g. `query={{ data, isError, isFetching }}`) just to lower prop count; pass direct fields or an existing domain entity when it matches the boundary.
- **Impossible states & UI boundaries**: replace mutually exclusive boolean flags with one discriminated union (`kind`); keep independent flags separate. Decide business availability once at the UI boundary (returning a named reason when needed) and derive visuals from it.
- **Minimal API & single source of truth**: check real callers before adding a prop or export (no unused exports or redundant props; standard styling extension props like `className` on reusable UI/layout components are allowed). Test refactors by mentally adding one new variant/threshold - derive dependent values from one definition (typed `Record` lookup or shared constants like `src/constants/breakpoints.ts` + `useViewportLayout` + boundary tests) so one change does not require hunting parallel branches.
- **Branching & JSX**: keep ternaries single-line and trivial; replace multi-line/nested ternaries or long boolean chains with early-return helpers (`is*`, `assert*`) or typed lookup tables. Keep single-statement early returns and single-expression arrows on one line when clean. Extract reusable JSX into a named component (never JSX in local variables) and use `{condition && <El />}` with an explicit boolean.

### React Compiler, Styling, Forms, Modals & i18n

- **React Compiler (`experiments.reactCompiler: true`)**: skip manual `useMemo`/`useCallback` unless profiling proves a bailout or an external RN/UI API requires reference stability. Never read/write `ref.current` during render or use dummy-dep `useMemo`. Derive computed flags instead of mirroring in `useState`/`useEffect`; check flex/tokens/`useViewportLayout` before `onLayout`+`setState`. Avoid repeated `find`/parsing per row (index once for repeated lookups, keep readable multi-stage sorts).
- **Uniwind & Tailwind**: use Uniwind variants (`web:`, `native:`, `ios:`, `android:`) in `className` and `withUniwind`/`asChild` instead of `Platform.select` styles or inline `style` objects; keep `group`/`peer` unprefixed. Reserve `Platform.select`/`Platform.OS` for non-style behavior, platform components, and non-CSS props (including native-only `placeholderTextColorClassName` - web placeholder color uses `--placeholderTextColor` in `src/global.css`). Prefer canonical Tailwind scale classes (`p-px`, `w-4.5`, `lg:w-75`) and existing tokens over arbitrary values. Inline single-use classes, extract a small component when a visual node repeats (no extra wrapper `View` without a layout/scroll/gesture/a11y role), use module-local `cn` for shared layout across different components, and `cva` (see `src/ui/banner.tsx`) for variants.
- **i18n boundary**: (1) domain/store/database/validation/static registries return raw data, `TranslationKey`, or `FormError` with zero translation calls; (2) inline UI text and tiny file-private helpers use a single `useT()`, `useFormatters()`, or `useI18n()` subscription in the component; (3) reusable localized formatting/sorting lives as pure `(i18n: I18n, ...)` functions in feature `utils/`, called via `useI18n()` in React, `getCurrentI18n()` in imperative handlers (one snapshot per handler), and `getI18n(locale)` in tests.
- **Forms & Zustand**: use `src/features/form/`, a flat `*Draft` state, and headless `create*FormStore`. Subscribe with primitive selectors or `useShallow` - never return a fresh object literal from a selector.
- **Modals & portals**: for stateless confirmation `AlertDialog`s opened by a single control, prefer uncontrolled `<AlertDialog>` + `<AlertDialogTrigger asChild>` with no local `open` state (`AlertDialogContent` already mounts only while open). Mount stateful modal sessions (e.g. `SheetModal` forms) only while open (keyed by entity/session id), never reset hidden modals via `useEffect`/`useRef`. On native, `@rn-primitives/portal` renders `*Content` under root `<PortalHost />` without inheriting child contexts: place local `*FormStoreProvider` (and confirmation `AlertDialog`s) inside `*Content`. When `SheetModal` needs `onRequestClose` tied to store state, create `store` in the session component, pass it to `*FormStoreProvider` inside `*Content`, and read `store.getState()` in `onRequestClose`.

## 3. OpenSpec + `design/` Workflow & Task-per-Commit

- UI changes loop: (1) `openspec-propose` (`proposal.md` + behavior-only `specs/`, no colors/spacing/pixels) -> (2) `design/mockups/<area>/` (update `design/DESIGN.md` if new tokens/patterns emerge) -> (3) `openspec-update-change` (sync behavior discoveries, link `DESIGN.md` and mockups in `design.md`, finalize `tasks.md`) -> (4) `openspec-apply-change` -> (5) `openspec-archive-change`.
- Sync active OpenSpec artifacts (`proposal.md`, `specs/`, `design.md`, `tasks.md`) and `docs/`/`design/` in the same turn whenever user edits or implementation diverge.
- During `openspec-apply-change`, complete one atomic task (or commit-sized group) from `tasks.md` at a time unless asked to batch. Use narrow checks (`npm run lint`, `npm run types`, targeted `npx jest`) while iterating. Before handoff, update `tasks.md`, run `npm run check` (runs `format:check`, `lint`, `types`, and full `test:check` - do not duplicate tests already covered and do not leave `tasks.md` checked on failure), summarize, and propose one commit message.

## 4. Pre-Handoff Self-Check

- Reviewed full formatted diff (including new files, tests, and sibling code in scope).
- Verified decomposition against the anti-formal criterion (single decision point, less data assembled/passed, simpler call site); removed artificial wrappers, redundant props/exports, long ternaries, and impossible state combinations.
- Checked state sources, narrow Zustand selectors, subscriptions before early `return null` (split a thin guard wrapper when clean), effects, per-row loops, and render cost without sacrificing readability.
- Checked UI primitives (including compound subcomponents like `Banner*` and conflicting base `cva` classes such as responsive `h-*`), unnecessary `View` wrappers, platform exceptions, canonical Tailwind classes/tokens, and single-source thresholds/tests; no shared class variable for a single component type (style the component or extract a small component instead, reserving `cn` variables for genuinely different components).
- Verified names, types, concise lowercase comments for non-obvious invariants, required checks, and working tree vs Git index status.
