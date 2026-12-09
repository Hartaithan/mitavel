# Design

## Context

Mitavel has completed Phase 1 items 1 and 2 (`setup-ui-stack` and `setup-testing`), establishing Expo SDK 58 (`react 19.3.0`, `react-native 0.88.1`, `expo-router ~58.0.34`, `reactCompiler: true`, `web.output: "single"`), Uniwind + Tailwind CSS v4 (`src/global.css`), React Native Reusables primitives (`src/ui/`), `react-native-svg` + D3, `react-native-ui-datepicker`, and Jest (`jest-expo`). Currently, `src/global.css` holds neutral zinc placeholder tokens, `src/ui/calendar.tsx` hardcodes `#fafafa` for arrow tinting, `app.json` uses `#208AEF` for splash background, no `design/DESIGN.md` exists, no cross-platform font is loaded, and no icon library is installed.

The visual direction is **"Nocturnal Cobalt"** (calm nocturnal fintech): deep obsidian canvas, cobalt ambient top glow, saturated cobalt-periwinkle hero gradient card, dark slate cards with subtle hairline borders, floating frosted-glass mobile bottom navigation, high-contrast inverse white active pills, tabular numerals with muted fractional decimals, and restrained mint/coral/amber semantic accents. See [proposal.md](./proposal.md) for scope and [specs/design-system/spec.md](./specs/design-system/spec.md) for observable requirements.

Repository constraints that shape this design:

- ESLint enforces `func-style: ["error", "expression"]` and disallows function declarations outside `src/ui/**/*.{ts,tsx}`.
- CLI-generated React Native Reusables files (`src/ui/text.tsx`, `button.tsx`, `input.tsx`, `popover.tsx`) remain untouched (only `src/ui/calendar.tsx` is hand-authored).
- Dark-only UI (`userInterfaceStyle: "dark"`), client-side SPA web (`web.output: "single"`), and strict `en` (default) + `ru` localization with `RUB`/`USD` currencies.

## Goals / Non-Goals

**Goals:**

- Establish `design/tokens.css` as the single source of truth for all dark-only color and gradient tokens, shared directly between `src/global.css` and browser mockups.
- Establish `design/DESIGN.md` as the comprehensive, self-contained visual and UX specification for Mitavel ("Nocturnal Cobalt").
- Validate the design system visually on a single-file, zero-server overview mockup (`design/mockups/overview/index.html`) built on shared helpers (`design/mockups/shared/`) and direct `design/tokens.css` import, folding user feedback into `design/DESIGN.md`, `design/tokens.css`, `design/mockups/overview/index.html`, and `docs/product.md` before wiring tokens into `src/`.
- Wire `design/tokens.css` into `src/global.css` via `@theme static` and consume CSS variables in JS/Native APIs (`Calendar`, `ThemeProvider`, SVG charts, icons) via Uniwind `useCSSVariable` without duplicate TypeScript color maps.
- Load `Inter` (400, 500, 600, 700) cross-platform via `@expo-google-fonts/inter` with safe `SplashScreen` lifecycle handling and per-weight font-family tokens that render identically on Android, iOS, and Web.
- Install `lucide-react-native` over the existing `react-native-svg` runtime for consistent outline iconography.
- Align `docs/roadmap.md` Phase 1 boundaries for the merged `design-system` slice, `i18n-and-currency`, and `app-shell`.

**Non-Goals:**

- Creating mockups for secondary feature screens (instrument CRUD, cash flows, maturity planner, settings/backup - scoped to Phase 3-5 UI slices).
- Implementing runtime i18n dictionaries, `Intl` formatters, or currency/FX state (`i18n-and-currency`, Phase 1 item 4).
- Building navigation tabs, floating mobile bottom bar, or desktop left sidebar (`app-shell`, Phase 1 item 5).
- Building feature screens, D3 chart components, or simulation/store logic (Phase 2 and Phase 3).
- Modifying CLI-generated RNR primitives (`text.tsx`, `button.tsx`, `input.tsx`, `popover.tsx`).

## Decisions

### 1. Visual Direction & Complete Component Blueprint ("Nocturnal Cobalt" in `design/DESIGN.md`)

- **Decision**: Define the self-contained Nocturnal Cobalt visual system in `design/DESIGN.md` with exact values and component anatomy so both mockups and React Native screens share an unambiguous blueprint:
  - **Atmosphere & Surface Hierarchy**:
    - `--token-background`: `#07090F` (deep obsidian canvas, zero pure `#000000` crush)
    - `--token-sidebar`: `#0A0D16` (desktop web left navigation rail)
    - `--token-surface-inset`: `#0D1018` (nested wells, chart plot areas, subtle table bands)
    - `--token-card`: `#121622` (primary card surface, `rounded-[20px]` on cards / `rounded-[24px]` on hero, `1px` hairline border)
    - `--token-popover`: `#171C2B` (elevated popovers, calendar dropdown, chart scrubber tooltips)
    - `--token-secondary` / `--token-muted` / `--token-accent`: `#1C2233` (inactive filter pills, secondary buttons, hover/active wells)
    - `--token-border` / `--token-input`: `#22293C` (crisp `1px` hairline structural borders; equivalent to `rgba(255, 255, 255, 0.08)` over `#121622`)
    - `--token-border-subtle`: `rgba(255, 255, 255, 0.07)` (card perimeter stroke without heavy drop shadows)
    - `--token-foreground`: `#F8FAFC` (primary headings, KPI integers, active text)
    - `--token-foreground-secondary`: `#CBD5E1` (secondary body copy)
    - `--token-muted-foreground`: `#8D98B2` (field labels, timestamps, axis ticks, inactive nav icons)
    - `--token-subtle-foreground`: `#636E88` (muted fractional decimals, tertiary captions)
  - **Brand, Interactive & Inverse Active Pills**:
    - `--token-primary`: `#2F62E8` with `--token-primary-foreground`: `#FFFFFF` (WCAG AA contrast > 5.0:1 for primary CTA buttons and selected calendar/form states)
    - `--token-ring`: `#5B8BFF` (focus ring and luminous highlight)
    - `--token-chip-active`: `#F8FAFC` with `--token-chip-active-foreground`: `#07090F` (high-contrast white inverse active pills for horizon selectors `1Y`/`18M`/`3Y`/`5Y`, chart range tabs, and active filter chips)
  - **Atmospheric Ambient Top Glow & Hero Card**:
    - **Ambient Top Glow**: Soft radial cobalt wash anchored at top-center behind the screen header (`--token-glow-core: #2F66F6` at `0.34` opacity -> `--token-glow-mid: #1B3FA8` at `0.16` -> `#0D1938` at `0.06` -> transparent at `68%` radius), implemented via `react-native-svg` `RadialGradient` in the app and inline `<svg>` in mockups.
    - **Hero KPI Card**: Deep nocturnal cobalt gradient rendered via `react-native-svg` (`--token-hero-start: #12265E` -> `--token-hero-mid: #1B3B8C` -> `--token-hero-end: #2952BA`, `>= 6.6:1` contrast with `#FFFFFF`) with `1px` border `rgba(147, 184, 255, 0.24)` and `rounded-[24px]`. Contains: top label (`Total portfolio`) with instrument count badge, large `36-40px` `tabular-nums` integer figure in `#FFFFFF` with muted fractional decimals (`20px`, `rgba(226, 236, 255, 0.76)`), current monthly passive income and weighted average yield (`+44,446 RUB / mo now · 11.85% avg yield`), and a 4-column row of `44px` translucent circular quick-action buttons (`rgba(255, 255, 255, 0.11)` fill, `1px` `rgba(255, 255, 255, 0.16)` border, `20px` white outline icon + `11px` label underneath: `Add Deposit`, `Cash Flow`, `Override`, `Rollover`).
  - **Frosted Glass Controls & Floating Navigation**:
    - `--token-glass-surface`: `rgba(18, 22, 34, 0.84)` + `1px` border `rgba(255, 255, 255, 0.10)` (with `backdrop-blur-xl` on Web). Used for the `60px`-tall `rounded-full` floating mobile bottom navigation bar (4 tabs: `Overview`, `Portfolio`, `Maturities`, `Settings`) and interactive chart tooltips.
    - `--token-glass-control`: `rgba(255, 255, 255, 0.08)` + `1px` border `rgba(255, 255, 255, 0.10)` for `36px` circular header action buttons.
  - **Financial Semantics & Chart Series**:
    - `--token-positive`: `#34D399` and `--token-positive-muted`: `rgba(52, 211, 153, 0.14)` (yield, gains, surplus, on-track status)
    - `--token-destructive` / `--token-negative`: `#F06464` and `--token-negative-muted`: `rgba(240, 100, 100, 0.14)` (taxes, shortfalls, income drop-off)
    - `--token-warning`: `#F5B041` and `--token-warning-muted`: `rgba(245, 176, 65, 0.14)` (upcoming maturities, Working Draft dirty state)
    - `--token-chart-nominal`: `#5B8BFF` (primary projection line / primary bar highlight)
    - `--token-chart-after-tax`: `#34D399` (after-tax overlay curve)
    - `--token-chart-inflation`: `#A78BFA` (real purchasing-power curve)
    - `--token-chart-expenses`: `#F5B041` (expense coverage threshold / target)
    - `--token-chart-muted`: `#252D42` (secondary comparison bars / inactive gauge track)
    - `--token-chart-grid`: `rgba(255, 255, 255, 0.06)` (subtle dashed/hairline gridlines)
  - **Four Core Data Visualization Patterns (`react-native-svg` + D3)**:
    1. **Semicircle Expense Coverage Gauge**: `180deg` arc with outer radial tick marks (`2px` segments), muted `#252D42` track, luminous cobalt gradient fill (`#2E5EF2` -> `#6895FF`) with subtle outer glow and bright `#FFFFFF`/`#7CA4FF` indicator dot at progress tip, centered large percentage/total (`tabular-nums`), status badge (`81% covered` / `On track`), and min/max captions below.
    2. **Projection Area & Line Chart**: Smooth D3 curve (`#5B8BFF` stroke `2px` + soft vertical area gradient fade), optional dashed/solid mode overlay curves (`#34D399` after-tax, `#A78BFA` inflation-adjusted, `#F5B041` expense line), vertical scrubber hairline with floating frosted-glass tooltip (`#171C2B` / `rgba(23, 28, 43, 0.92)`, date + exact value + delta), and an optional bottom micro-bar strip (`2px`-wide vertical event ticks) showing monthly payout/maturity pulses.
    3. **Comparative Monthly Income Bars**: Rounded-top vertical bars (`rx=8`) with direct numeric values and signed `%` deltas above each bar; highlighted bar uses cobalt vertical gradient (`#4D7CF7` -> `#1E3A8A`) while comparison bars use slate gradient (`#252D42` -> `#171C2B`), plus clean 2-column summary KPI wells underneath.
    4. **Instrument Row Micro-Sparklines & Allocation Bars**: Compact `44x18px` inline sparkline (`#34D399` or `#5B8BFF` / `#F06464` based on rate/maturity trajectory) inside each `56-64px` row (`36px` circular icon badge on left, instrument name + rate/maturity metadata, sparkline, right-aligned balance + signed monthly yield), plus `4px`-tall horizontal share bars (`#2F62E8` over `#1C2233`) and `2x10px` segmented health/coverage strips.
  - **Card Headers, Rows & Working Draft Bar**:
    - Section headers pair `16px` SemiBold title on left with `See all` muted action link on right.
    - Working Draft dirty bar sits cleanly above content (or pinned in header/rail on desktop) with `--token-warning` dot + explicit `"Unsaved draft changes"` text + `Revert` (ghost) and `Save baseline` (primary `#2F62E8`) actions.
- **Rationale**: Separating `--token-primary` (`#2F62E8`) from `--token-chart-nominal` (`#5B8BFF`) and `--token-chip-active` (`#F8FAFC`) preserves the calm nocturnal aesthetic while guaranteeing WCAG AA contrast on white-on-blue buttons and dark-on-white active chips. Documenting exact anatomy in `design/DESIGN.md` ensures zero guesswork for mockup and UI authors.
- **Alternatives considered**: Using `#4D7CF7` directly as `--color-primary` fails WCAG AA with white text; adding `expo-linear-gradient` and `expo-blur` introduces extra native surface differences when `react-native-svg` is already in the stack.

### 2. Single-Source CSS Token Architecture (`design/tokens.css` -> `src/global.css` + Uniwind `useCSSVariable`)

- **Decision**: Maintain `design/tokens.css` as plain CSS `:root { --token-*: ...; }` (no `@import "tailwindcss"`, no `@import "uniwind"`, no `@theme` syntax) so it is 100% valid standard CSS. `src/global.css` imports `../design/tokens.css` and maps every semantic token inside `@theme static { --color-background: var(--token-background); ... }` alongside explicit per-weight `Inter` font-family tokens. Because `@theme static` forces Uniwind to preserve every CSS variable in its runtime store even before a class is used in JSX, any non-class consumer (`src/ui/calendar.tsx` `tintColor`, `src/hooks/use-navigation-theme.ts` for `src/providers/root.tsx` `ThemeProvider`, future `react-native-svg` strokes/fills, and `lucide-react-native` `color` props) reads colors directly via Uniwind's built-in `useCSSVariable("--color-...")` hook. `tests/theme-tokens.test.ts` parses `design/tokens.css` and `src/global.css` to assert that every `--token-*` referenced by `src/global.css` exists in `design/tokens.css` and no light-theme tokens exist. The sole static exception is `app.json` (`expo-splash-screen.backgroundColor: "#07090F"`), which is read natively before JS/CSS initializes.
- **Rationale**: Eliminates `src/constants/theme.ts` completely, ensuring a true single source of truth (`design/tokens.css`) shared by Native, Web, and static HTML mockups with zero manual synchronization.
- **Alternatives considered**: Maintaining a parallel `src/constants/theme.ts` object (rejected because it duplicates color hexes and risks drift from `src/global.css`) or reading CSS custom properties via DOM APIs (does not work on iOS/Android, whereas Uniwind `useCSSVariable` works uniformly on Native and Web).

### 3. Single-File Zero-Server Mockups with Tailwind CDN & Shared Kit (`design/mockups/`)

- **Decision**: Organize mockups with a shared layer in `design/mockups/shared/` and one self-contained HTML file per screen area (starting with `design/mockups/overview/index.html`):
  - **Direct `file://` execution**: Every mockup opens directly in any browser without a dev server or build step.
  - **Tailwind CSS v4 Browser CDN**: Each HTML file loads `https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4` and links `../../tokens.css` directly via `<link rel="stylesheet" href="../../tokens.css">`.
  - **Shared `design/mockups/shared/theme.js`**: Loaded synchronously before the Tailwind CDN script; injects a single `<style type="text/tailwindcss">` block mapping `@theme inline { --color-background: var(--token-background); ... }` and shared utility classes (`.tabular-nums`, frosted glass, subtle scrollbars) so Tailwind utilities work identically across all mockups without repeating `@theme` in each HTML file.
  - **Shared `design/mockups/shared/kit.js`**: Exposes reusable layout shells and components across all screen mockups: top bar with Mobile (`390px` phone frame) / Desktop Web (`1280px` sidebar + 2-column bento) viewport switcher, floating glass 4-tab mobile bottom nav, desktop left sidebar (`228px`), ambient cobalt top glow `<svg>`, Working Draft dirty bar toggle, Lucide-style outline SVG icon dictionary, and the anonymized canonical portfolio dataset from `docs/product.md` (Bank A-F, RUB/USD).
  - **Overview Mockup Scope (`design/mockups/overview/index.html`)**: Renders the overview screen for both Mobile and Desktop Web viewports using the canonical scenario, including hero capital/income card with quick actions, composable Core Mode toggles (`After-Tax`, `Inflation`, `Monthly Expenses`) with live preview deltas, projection chart, semicircle expense-coverage gauge, comparative monthly income bars, upcoming maturities list, and instrument summary rows with micro-sparklines. Contains **no language toggle** (uses default English `en` copy).
  - **Visual Review Gate**: Task group 1 (`design/tokens.css`, `design/DESIGN.md`, `design/mockups/shared/`, `design/mockups/overview/index.html`) completes with a user visual review and in-place refinement pass BEFORE task group 2 wires tokens into `src/`.
- **Rationale**: Keeping `design/tokens.css` separate from `src/global.css` avoids `@import "uniwind"` breaking browser Tailwind CDN and avoids `file://` CORS blocks on CSS `@import` (since `<link rel="stylesheet">` and `<script src>` load cleanly over `file://`). Putting layout shells, icons, and theme bindings in `design/mockups/shared/` ensures zero duplication across `overview` and future screen mockups.
- **Alternatives considered**: Separate `mobile.html` and `desktop.html` files (duplicates shell markup), importing `src/global.css` directly (fails in browser CDN due to `@import "uniwind"` and `file://` CSS `@import` CORS), or adding language toggles inside mockups (unnecessary visual noise during layout review).

### 4. Cross-Platform Inter Font Loading & Per-Weight Tokens

- **Decision**: Install `@expo-google-fonts/inter` (via `npx expo install`) and load `Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, and `Inter_700Bold` via `useFonts` inside `src/hooks/use-app-fonts.ts` (consumed by `src/app/_layout.tsx`). Call `SplashScreen.preventAutoHideAsync()` at module scope in `src/app/_layout.tsx` and hide the splash screen inside `useEffect` in `src/hooks/use-app-fonts.ts` whenever `fontsLoaded || fontError` becomes true (never blocking render indefinitely if `fontError` is set). In `src/global.css` `@theme static`, define explicit weight tokens (`--font-sans: "Inter_400Regular"`, `--font-sans-medium: "Inter_500Medium"`, `--font-sans-semibold: "Inter_600SemiBold"`, `--font-sans-bold: "Inter_700Bold"`) for Native alongside a web-only `:root { @variant web { ... } }` fallback stack (`ui-sans-serif, system-ui, sans-serif`), paired with `tabular-nums` guidelines in `design/DESIGN.md`.
- **Rationale**: On Android React Native, pairing a single `fontFamily` with `fontWeight: "600"` does not reliably select the SemiBold font face unless the exact loaded font face name (`Inter_600SemiBold`) is specified. Explicit per-weight tokens guarantee consistent rendering across iOS, Android, and Web.
- **Alternatives considered**: Relying on system fonts (inconsistent metrics and Cyrillic/tabular-numeral behavior across Android OEMs) or single `Inter` family name with numeric weights (breaks Android weight mapping).

### 5. Vector Iconography (`lucide-react-native`)

- **Decision**: Install `lucide-react-native` and standardize in `design/DESIGN.md` on `strokeWidth={1.75}` (default) / `1.5` (large/nav), with fixed icon sizes (`16px` inline/badges, `20px` inputs/buttons/nav, `24px` hero quick-actions) and Tailwind `accent-*` / `useCSSVariable` semantic colors.
- **Rationale**: `lucide-react-native` renders through the already-installed `react-native-svg`, matches the crisp outline aesthetic of Nocturnal Cobalt, and pairs naturally with React Native Reusables.
- **Alternatives considered**: `@expo/vector-icons` (mixed icon families and font-icon loading overhead).

### 6. Charting, Responsive Layout, Draft/Empty/Error States & `en`/`ru` Rules in `design/DESIGN.md`

- **Decision**: Document concrete, Mitavel-specific patterns in `design/DESIGN.md` using anonymized canonical figures:
  - **SVG + D3 Charts**: (1) Semicircle Expense Coverage Gauge (radial ticks + glowing cobalt arc), (2) Capital & Passive Income Projection Area+Line Chart with interactive scrubbing tooltip and dashed/violet overlay curves for composable modes, (3) Comparative Monthly Income Bars (gross vs after-tax / base vs rollover), and (4) Micro-sparklines and horizontal allocation bars inside instrument rows.
  - **Responsive Layout**: Mobile (`< 1024px`, single-column flow with compact 2-col KPI tiles on `>= 768px` tablet and floating glass bottom nav) vs Desktop Web (`>= 1024px`, `228px` fixed left sidebar `#0A0D16` with `#22293C` right border + centered `1200px` max-width 2-column bento workspace).
  - **States & Localization**: Persistent Working Draft dirty indicator (`warning` amber dot/badge + explicit `"Unsaved changes"` / `"Несохраненные изменения"` label + Save/Revert actions), calm empty/error cards with single clear recovery CTA, `en` (`1,000,000.00 RUB` / `$48,392.18`) vs `ru` (`1 000 000,00 ₽` / `48 392,18 $` with non-breaking spaces), and 20-30% horizontal/vertical label expansion budget for `ru` strings.
- **Rationale**: Ensures `design/mockups/overview/`, `app-shell`, and Phase 3 UI slices share exact visual, localization, and accessibility contracts.

### 7. Minimal Touch Surface on Existing `src/ui/` & `app.json`

- **Decision**: Leave CLI-generated RNR primitives (`src/ui/text.tsx`, `button.tsx`, `input.tsx`, `popover.tsx`) untouched so they automatically inherit the updated semantic `@theme static` tokens (`bg-background`, `bg-primary`, `bg-card`, `border-border`). Update only `app.json` (`expo-splash-screen` `backgroundColor` -> `"#07090F"`) and `src/ui/calendar.tsx` (`useCSSVariable("--color-foreground")` with fallback for navigation arrow `tintColor`).
- **Rationale**: Preserves `AGENTS.md` rule for CLI-generated `src/ui/` files while eliminating the starter splash flash and hardcoded calendar literal without introducing a TypeScript color mirror.

## Risks / Trade-offs

- **Android custom font weight mapping** -> Defining explicit `--font-sans-*` tokens (`Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, `Inter_700Bold`) and documenting usage in `design/DESIGN.md` ensures reliable weight rendering on Android.
- **Uniwind `useCSSVariable` availability for unused tokens** -> Using `@theme static` in `src/global.css` guarantees every token is preserved in Uniwind's runtime store even if not referenced by a `className` yet, and `src/uniwind-types.d.ts` is updated if Uniwind emits new types.
- **Browser `file://` CORS & CDN offline limitations on mockups** -> Loading `design/tokens.css` via `<link rel="stylesheet">` and shared code via `<script src="../shared/...">` works over `file://` without CORS errors; `@tailwindcss/browser@4` CDN requires network access on first load.
- **Web vs Native frosted glass (`backdrop-blur`)** -> Native platforms without `expo-blur` rely on high-opacity translucent slate (`rgba(18, 22, 34, 0.88)`) + hairline border, while Web adds `backdrop-blur-xl`; both remain legible and dark-only.
- **Splash screen hang on font error** -> Handling `[fontsLoaded, fontError]` together in `useEffect` guarantees `SplashScreen.hideAsync()` runs even if a font fails to load.
- **Expo SDK 58 / React 19 / React Compiler compatibility for new packages** -> Verified via `npm run check`, `npm test`, and `npx expo export --platform web` before closing the change.
- **Mockup-to-React-Native visual drift** -> Restrict `design/mockups/overview/index.html` styling and inline SVG primitives to constructs that map directly to Uniwind classes and `react-native-svg` + D3 capabilities.
