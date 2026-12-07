# Design

## Context

Mitavel is currently on the baseline Expo SDK 58 template (`expo ~58.1.1`, `react 19.3.0`, `react-native 0.88.1`, `expo-router ~58.0.34`, `typescript ~6.0.3`, `typedRoutes: true`, `reactCompiler: true`). `app.json` defaults to `userInterfaceStyle: "automatic"` and `web.output: "server"`. `src/` contains only `src/global.css` (font-family CSS custom properties), `src/app/_layout.tsx`, and `src/app/index.tsx` using `StyleSheet`.

`eslint.config.js` enforces strict rules including `func-style: ["error", "expression"]` and `no-restricted-syntax` disallowing `FunctionDeclaration` and non-method `FunctionExpression` (only arrow functions are permitted), alongside `eqeqeq: "error"`. `design/DESIGN.md` and `design/mockups/` do not exist yet; they are scheduled for Phase 1 items 3 and 4 (`design-system` and `key-overview-mockups`), so this change establishes only minimal neutral dark-only placeholder tokens. See [proposal.md](./proposal.md) for scope and [specs/ui-stack/spec.md](./specs/ui-stack/spec.md) for observable requirements.

## Goals / Non-Goals

**Goals:**

- Establish the exact Phase 1 item 1 UI technology stack from `docs/roadmap.md` and `docs/architecture.md` across iOS, Android, and client-side Web.
- Enforce a dark-only runtime theme invariant at both Expo config and Uniwind/Navigation runtime layers.
- Wire Uniwind + Tailwind CSS v4 compilation and React Native Reusables conventions aligned with `src/ui/` and `src/utils/styles.ts`.
- Verify `react-native-svg` + `d3-shape`/`d3-scale` and `react-native-ui-datepicker` interoperability on Expo SDK 58 / React 19 / React Compiler.

**Non-Goals:**

- Authoring the final design system (`design/DESIGN.md`), brand palette, or screen mockups (`design/mockups/`).
- Implementing navigation tabs (`app-shell`), `en`/`ru` localization (`i18n-and-currency`), draft-dirty bars, or store/simulation state.
- Setting up the unit test runner (`setup-testing` is Phase 1 item 2).

## Decisions

### 1. Expo Runtime & Client-Side Web Output (`app.json`)

- **Decision**: Set `expo.userInterfaceStyle` to `"dark"` and `expo.web.output` to `"single"`.
- **Rationale**: Local-first persistence (`window.localStorage` on web) requires client-side SPA execution without SSR or static pre-render hydration mismatches. Locking `userInterfaceStyle` to `"dark"` ensures native system APIs (splash/system UI/dialogs) match the dark-only MVP constraint.
- **Alternatives considered**: Leaving `"static"` or `"server"` web output was rejected because browser-only persistence and dark-only runtime theme initialization cause hydration mismatches under SSR/static rendering.

### 2. Uniwind + Tailwind CSS v4 Pipeline (`metro.config.js`, `src/global.css`, `src/uniwind-types.d.ts`)

- **Decision**: Install `uniwind` and `tailwindcss`. Create `metro.config.js` wrapping `getDefaultConfig(__dirname)` with `withUniwindConfig(config, { cssEntryFile: "./src/global.css", dtsFile: "./src/uniwind-types.d.ts" })` as the outermost Metro wrapper. Configure `src/global.css` with `@import "tailwindcss";` and `@import "uniwind";`, preserving existing `--font-*` custom properties and adding minimal dark-only semantic placeholder tokens inside `@theme` (`--color-background`, `--color-foreground`, `--color-card`, `--color-card-foreground`, `--color-popover`, `--color-popover-foreground`, `--color-primary`, `--color-primary-foreground`, `--color-secondary`, `--color-secondary-foreground`, `--color-muted`, `--color-muted-foreground`, `--color-accent`, `--color-accent-foreground`, `--color-border`, `--color-input`, `--color-ring`, `--color-destructive`, `--color-destructive-foreground`).
- **TypeScript & ESLint handling**: Add `src/uniwind-types.d.ts` to `eslint.config.js` `globalIgnores` so generated declarations are not linted. Ensure `tsconfig.json` includes `src/uniwind-types.d.ts` (already covered by `**/*.ts` or explicitly listed). Commit the initial generated/stubbed `src/uniwind-types.d.ts` (instead of gitignoring it) so `npm run check` (`tsc --noemit`) passes on a clean checkout before Metro runs.
- **Alternatives considered**: NativeWind v4 was not chosen because `docs/architecture.md` specifies Uniwind (Tailwind CSS v4 CSS-first runtime). Gitignoring `src/uniwind-types.d.ts` was rejected because CI or fresh `npm run types` checks would fail until Metro starts.

### 3. Dark-Only Runtime Lock & Root Provider Tree (`src/app/_layout.tsx`)

- **Decision**: Call `Uniwind.setTheme("dark")` at module initialization in `src/app/_layout.tsx` (which locks the active theme to `"dark"` and sets `hasAdaptiveThemes` to `false`). Wrap the root tree with `withUniwind(GestureHandlerRootView)` (`className="flex-1 bg-background"`), `SafeAreaProvider`, `ThemeProvider` (`value={DarkTheme}` imported directly from `"expo-router"`), `<StatusBar style="light" />`, `<Stack />`, and `<PortalHost />` as the final child.
- **Rationale**: `Uniwind.setTheme("dark")` guarantees device light-mode settings never flip Uniwind variables, while `DarkTheme` and `<StatusBar style="light" />` keep navigation headers, backgrounds, and system bars consistent across iOS, Android, and Web. `PortalHost` must sit at the root to support future RNR overlays.
- **Alternatives considered**: Reading `useColorScheme()` or wiring an adaptive theme provider was rejected per the MVP dark-only constraint.

### 4. React Native Reusables Alignment (`components.json`, `src/utils/styles.ts`, `src/ui/`)

- **Decision**: Install `@rn-primitives/portal`, `@rn-primitives/slot`, `@rn-primitives/popover`, `class-variance-authority`, and `cn`. Create `components.json` with `tsx: true`, `rsc: false`, `tailwind.config: ""`, `tailwind.css: "src/global.css"`, and aliases matching `AGENTS.md` (`ui: "@/ui"`, `components: "@/components"`, `utils: "@/utils/styles"`, `lib: "@/utils"`, `hooks: "@/hooks"`). Implement `src/utils/styles.ts` to re-export `cn` from `"cn"` and export `mergeClassNames` and `mergeStyles` for slot-based dictionaries, and install `src/ui/text.tsx`, `src/ui/button.tsx`, `src/ui/input.tsx`, `src/ui/popover.tsx`, and `src/ui/native-only-animated-view.tsx` via `@react-native-reusables/cli`, keeping CLI-generated files untouched (formatting only, except `src/ui/input.tsx` which uses Uniwind's `placeholderTextColorClassName="accent-muted-foreground"` instead of `placeholder:text-*` so placeholder colors render consistently on Native and Web). Disable `func-style` and `no-restricted-syntax` for `src/ui/**/*.{ts,tsx}` in `eslint.config.js`.
- **Rationale**: Using the `cn` package provides a faster, zero-dependency drop-in replacement for `clsx` + `tailwind-merge`, while keeping `src/utils/styles.ts` as a single-file re-export preserves the `@/utils/styles` alias configured in `components.json` for React Native Reusables components. Placing primitives under `src/ui/` and utilities under `src/utils/` matches the repository layout in `AGENTS.md` and `docs/architecture.md`. Scoping an ESLint override to `src/ui/**/*.{ts,tsx}` keeps CLI-generated templates untouched and simplifies future component additions or updates via the CLI.
- **Alternatives considered**: Placing primitives in `src/components/ui/` and `src/lib/utils.ts` was rejected because `AGENTS.md` designates `src/ui/` and `src/utils/`. Using `clsx` + `tailwind-merge` directly was deferred in favor of `cn` for performance and zero-dependency footprint, while remaining a two-line fallback inside `src/utils/styles.ts`. Manually rewriting CLI-generated components to arrow functions was rejected so `src/ui/` stays clean and CLI-updatable.

### 5. Vector Charting (`react-native-svg` + `d3-shape` + `d3-scale`)

- **Decision**: Install `react-native-svg` via `npx expo install react-native-svg`, alongside `d3-shape`, `d3-scale`, `@types/d3-shape`, and `@types/d3-scale`. Compute scales and SVG path strings with pure D3 (`scaleLinear`, `line`) and render via `Svg` and `Path`.
- **Rationale**: Provides identical cross-platform vector rendering on iOS, Android, and Web without Skia/WASM bundle overhead or web COOP/COEP constraints.

### 6. Calendar Date Picker (`react-native-ui-datepicker`, `dayjs`, `src/ui/calendar.tsx`, `src/ui/date-picker.tsx`)

- **Decision**: Install `react-native-ui-datepicker` and `dayjs`. Build reusable `Calendar` (`src/ui/calendar.tsx`) and `DatePicker` (`src/ui/date-picker.tsx`) primitives under `src/ui/` following the shadcn/RNR composition pattern (`Popover` + `Input`-styled `Pressable` trigger + `Text` + `Calendar`). Define dark-only default `classNames` directly in `src/ui/calendar.tsx` (so Tailwind v4 / Uniwind scans every class from `src/` without `@source` into `node_modules`) with `mergeClassNames` and `mergeStyles` merging for overrides and `styles` fallback (`tintColor: "#fafafa"`) for navigation arrow images. `DatePicker` accepts ISO `YYYY-MM-DD` `value`, emits `dayjs(date).format("YYYY-MM-DD")` in `onChange`, and closes the `Popover` via `TriggerRef.close()` on selection.
- **Rationale**: Matches `docs/architecture.md` and `docs/product.md` calendar-date contract, avoids duplicating calendar styling across screens, and verifies `Popover` + `<PortalHost />` + `react-native-ui-datepicker` interoperability early.

### 7. Bootstrap Verification Screen (`src/app/index.tsx`)

- **Decision**: Temporarily replaced the starter `src/app/index.tsx` with a responsive dark-only verification surface (full-width scrollable container on mobile, centered `max-w-2xl` container on desktop web) displaying RNR `Text` and `Button`, a sample `react-native-svg` + D3 line chart using anonymized synthetic series data, and interactive `DatePicker` / `Calendar` primitives showing `YYYY-MM-DD` values. After manual Native/Web verification and SPA export verification succeeded, `src/app/index.tsx` was reverted to the minimal `HomeScreen` placeholder so no temporary demo code is kept in the repository. No draft-dirty bar or `en`/`ru` i18n switcher is included yet (deferred to `i18n-and-currency`, `app-shell`, and `draft-controls-ui`).
- **Rationale**: Gives immediate visual and interactive verification on Native and Web before `app-shell` replaces the entry route.

## Risks / Trade-offs

- **Expo SDK 58 / React 19.3 / React Compiler peer compatibility** -> Install Expo-managed native packages (`react-native-svg`) via `npx expo install`, verify `npm run check` after every task, and run `npx expo export --platform web` to catch bundler or React Compiler issues early.
- **Uniwind `classNames` propagation inside `react-native-ui-datepicker`** -> If specific picker slots fail to pick up Uniwind `classNames` on Native or Web, apply targeted `useDefaultStyles()` + `styles` prop overrides for those slots while keeping Uniwind classes as the primary styling path.
- **Generated `src/uniwind-types.d.ts` missing on clean checkout** -> Commit the generated `src/uniwind-types.d.ts` after Metro/Uniwind runs (and exclude it in `eslint.config.js` `globalIgnores`) so `npm run check` remains self-contained.
- **ESLint arrow-function rule vs RNR templates** -> Exempt `src/ui/**/*.{ts,tsx}` from `func-style` and `no-restricted-syntax` in `eslint.config.js` so CLI-generated components stay untouched (formatting only).
- **`cn` package resolution and Tailwind v4 token merging** -> Verify package `exports` resolution in Metro, TypeScript 6 type-checking, and merging of custom semantic tokens during setup; if any incompatibility surfaces, swap `src/utils/styles.ts` back to `clsx` + `tailwind-merge` in one file without changing any callers.
