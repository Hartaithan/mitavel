# Design

## Context

See `proposal.md` for motivation and `specs/app-shell/spec.md` for behavioral requirements.

Currently, `src/app/_layout.tsx` renders a root `<Stack />` around a single placeholder `src/app/index.tsx`, while `src/global.css`, `src/hooks/use-navigation-theme.ts`, `src/i18n/`, `src/hooks/use-currency.ts`, and `src/store/settings.ts` are already in place. The Nocturnal Cobalt shell chrome (floating glass bottom navigation on compact viewports, fixed `228px` left sidebar on desktop web, ambient top radial glow, standalone screen headers, and working-draft banner placement) is already specified in `design/DESIGN.md` (Sections 3, 4, 6, 9, 10) and visually validated in `design/mockups/overview/index.html` and `design/mockups/shared/kit.js` (`renderViewportShell`, `renderMobileBottomNav`, `renderDesktopSidebar`, `renderAmbientGlowSvg`), so no new throwaway mockup is required for this change.

## Goals / Non-Goals

**Goals:**

- Implement a single unified Expo Router `(tabs)` route tree with adaptive chrome (`BottomNavigation` for `!isDesktop` / `< 1024px`, `Sidebar` for `isDesktop` / `>= 1024px`) using `expo-router/ui`.
- Consume all colors, frosted glass surfaces, typography tokens, and SVG glow stops strictly from `src/global.css` / `design/tokens.css` via Uniwind classes and `useCSSVariable`.
- Provide a reusable `ScreenContainer` with ambient top glow, safe-area inset handling, compact bottom-bar clearance, standalone title headers, and a `banner` slot ready for Phase 3 `draft-controls-ui`.
- Wire live `displayCurrency` and manual FX rate selectors from `useSettingsStore` / `src/hooks/use-currency.ts` into the desktop sidebar footer without any hardcoded portfolio figures.
- Support `en` and `ru` localization across all shell labels, placeholders, and `+not-found` recovery without clipping or overlapping.

**Non-Goals:**

- Portfolio Zustand store, simulation engine integration, or persisted Working Draft / Saved Baseline state (Phase 2).
- Interactive Working Draft dirty bar logic (`draft-controls-ui`, Phase 3).
- Feature widgets (Hero KPI card, charts, instrument CRUD, cash flows, maturity planner, mode toggles, settings forms).
- Adding new npm dependencies or custom native tab-bar modules.

## Decisions

### 1. Headless `expo-router/ui` Tabs over `@react-navigation/bottom-tabs`

- **Choice**: Build the `(tabs)` layout with `Tabs`, `TabList`, `TabTrigger`, and `TabSlot` from `expo-router/ui`.
- **Rationale**: The compact floating pill (`60px` rounded-full glass bar) and desktop `228px` fixed left sidebar differ structurally (`flex-col` + absolute bottom overlay vs `flex-row` + persistent rail). Headless `expo-router/ui` primitives share one URL/route state across resizes, render proper web links/keyboard focus, and give full Uniwind styling control without fighting default native tab bar chrome.
- **Alternative considered**: `@react-navigation/bottom-tabs` with custom `tabBar` prop and conditional hiding on desktop; rejected because it still mounts bottom-tab layout wrappers and adds unnecessary layout friction on desktop web.

### 2. Breakpoint Classification, Split Constants & Feature Scope

- **Choice**: Keep cross-feature viewport primitives at `src/` root and move `app-shell`-specific constants and components into `src/features/app-shell/`:
  - `src/constants/breakpoints.ts`: `TABLET_BREAKPOINT = 768`, `DESKTOP_BREAKPOINT = 1024`.
  - `src/hooks/use-viewport-layout.ts`: pure `getViewportLayout(width)` returning `{ width, tier, isMobile, isTablet, isDesktop }` (omitting an ambiguous `isCompact` flag in favor of explicit `!isDesktop` / `isDesktop`), and `useViewportLayout()` wrapping `useWindowDimensions()`.
  - `src/features/app-shell/constants/navigation.ts`: canonical `APP_NAV_ITEMS` (routes, icon identifiers, i18n label keys).
  - `src/features/app-shell/constants/layout.ts`: `SIDEBAR_WIDTH = 228`, `BOTTOM_NAV_HEIGHT = 60`, `BOTTOM_NAV_BOTTOM_OFFSET = 12`, `BOTTOM_NAV_CONTENT_GAP = 28`, `WORKSPACE_MAX_WIDTH = 1200`, and pure `getBottomNavClearance(bottomInset)` returning `BOTTOM_NAV_HEIGHT + Math.max(bottomInset, BOTTOM_NAV_BOTTOM_OFFSET) + BOTTOM_NAV_CONTENT_GAP`.
- **Rationale**: Separating breakpoints, layout geometry, and navigation items avoids mixing cross-feature responsive primitives with `app-shell`-specific layout constants, eliminates magic numbers (`BOTTOM_NAV_CONTENT_GAP`), and keeps pure functions directly unit-testable in Jest without rendering React trees.

### 3. Mockup-to-Component Mapping (`design/DESIGN.md` & `design/mockups/`)

- **`renderAmbientGlowSvg` (`kit.js`) -> `src/features/app-shell/components/ambient-glow.tsx`**:
  - Renders `react-native-svg` `<Svg>` + `<RadialGradient>` (`cx="50%"`, `cy="0%"`, `r="68%"`) resolving `--color-glow-core`, `--color-glow-mid`, `--color-glow-outer`, and `--color-background` via `useCSSVariable`.
  - Positioned `absolute inset-x-0 top-0` with `pointerEvents="none"` so it never blocks touch or pointer events.
- **`renderMobileBottomNav` (`kit.js`) -> `src/features/app-shell/components/bottom-navigation.tsx`**:
  - Floating `h-15` (`60px`) `rounded-full` pill (`mx-4`), positioned near bottom (`bottom: Math.max(insets.bottom, BOTTOM_NAV_BOTTOM_OFFSET)`).
  - Uses `bg-glass-surface backdrop-blur-xl` on Web (`Platform.OS === "web"`) and `bg-glass-surface-native` on Native, with `border border-glass-border`.
  - Renders 4 equal-width `TabTrigger` items (`min-h-11 min-w-11` touch target) with `lucide-react-native` icons (`LayoutGrid`, `Wallet`, `CalendarClock`, `SlidersHorizontal`) at `19px` (`strokeWidth` `1.85` active / `1.5` inactive) and single-line labels. Active item uses `bg-glass-control text-foreground`; inactive uses `text-muted-foreground`.
- **`renderDesktopSidebar` (`kit.js`) -> `src/features/app-shell/components/sidebar.tsx`**:
  - Fixed `w-57` (`228px`) `shrink-0 bg-sidebar border-r border-border p-4 flex-col justify-between`.
  - Top brand block: `h-8 w-8` rounded-xl `bg-primary` emblem (`M`) + `Mitavel` + localized subtitle (`shell.brandSubtitle`).
  - Vertical `<TabList>` with 4 `h-11 rounded-xl` `TabTrigger` items; active item uses `bg-secondary text-foreground` with a cobalt left accent bar (`bg-primary`) and `18px` Lucide icons.
  - Bottom inset well (`bg-surface-inset rounded-2xl border border-border-subtle p-3.5`) reads live `useDisplayCurrency()` and `useFxRates()` from `src/hooks/use-currency.ts` (formatting `1 USD = <rate> RUB` with `tabular-nums`). Portfolio-dependent `Forecast from` metadata from the mockup is omitted until Phase 2-3 introduces the portfolio store.
- **`renderViewportShell` main area (`kit.js`, `index.html`) -> `src/features/app-shell/components/screen-container.tsx`**:
  - Root `flex-1 bg-background` containing `<AmbientGlow />` and a `ScrollView` (or non-scrolling wrapper when `scrollable={false}`) constrained to `max-w-300 w-full mx-auto`.
  - Horizontal padding: `px-4` when `!isDesktop`, `px-6 lg:px-7` on desktop.
  - Top padding: `insets.top + 16` when `!isDesktop`, `28` on desktop; bottom padding: `getBottomNavClearance(insets.bottom)` when `!isDesktop`, `32` on desktop.
  - Standalone title header (`text-2xl` `font-sans-bold` `tracking-tight text-foreground`, no eyebrow/kicker label) with optional `subtitle` (`text-xs text-muted-foreground`), `headerRight` slot, and `banner` slot directly below the header for future `draft-controls-ui` integration.
- **Initial Route Placeholders**:
  - The 4 `(tabs)` routes (`index.tsx`, `portfolio.tsx`, `maturities.tsx`, `settings.tsx`) compose `ScreenContainer` with a simple localized `<Text>` placeholder inside until Phase 3-5 feature screens replace them, avoiding extra throwaway wrapper components.
- **Root Layout & Routing (`src/app/_layout.tsx`, `src/app/(tabs)/_layout.tsx`, `src/app/+not-found.tsx`)**:
  - `src/app/_layout.tsx` configures `<Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor } }}>` (reading `--color-background` via `useCSSVariable`), removing `src/app/index.tsx` so `(tabs)/index.tsx` owns `/`.
  - `src/app/+not-found.tsx` uses `ScreenContainer` and `Button` (`src/ui/button.tsx`) with `<Link href="/" asChild>` to recover cleanly to Overview.

### 4. Localization & Russian (`ru`) Expansion Handling

- Add `shell` (`brandSubtitle`, `displayCurrencyLabel`, `manualFxLabel`, `placeholders` for all 4 destinations) and `notFound` (`title`, `description`, `backToOverview`) keys to `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts`.
- In `BottomNavigation`, each of the 4 `TabTrigger` items uses equal `flex-1` distribution, compact horizontal padding, and `numberOfLines={1}` + `adjustsFontSizeToFit` (or `minimumFontScale={0.85}` on native) so longer Russian labels (`Погашения`, `Настройки`) stay legible on `390px` viewports without wrapping or colliding.
- In `Sidebar`, `w-57` (`228px`) width with `truncate` / flexible label layout and `shrink-0 tabular-nums` right-aligned values prevents long Russian metadata labels from pushing currency/FX values off-screen.

## Risks / Trade-offs

- **`expo-router/ui` active state and web focus behavior** -> Verify `TabTrigger` `isFocused` render-prop or `usePathname()` alignment and `:focus-visible` ring styling (`focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`) across all 4 routes during implementation and web export.
- **Typed routes transition when replacing `src/app/index.tsx`** -> Moving `/` into `src/app/(tabs)/index.tsx` updates `.expo/types/router.d.ts`; run `npm run types` and `npx expo export --platform web` after route edits to confirm typed routes resolve cleanly.
- **Bottom bar clearance drift** -> Centralize `BOTTOM_NAV_HEIGHT` and `getBottomNavClearance` in `src/features/app-shell/constants/layout.ts` so `BottomNavigation` and `ScreenContainer` never diverge.
