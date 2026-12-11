# Proposal

## Why

Phase 1 items 1-4 (`setup-ui-stack`, `setup-testing`, `design-system`, and `i18n-and-currency`) established the cross-platform UI stack, dark-only Nocturnal Cobalt design tokens, `Inter` typography, `lucide-react-native` icons, and `en`/`ru` + `RUB`/`USD` localization and currency foundations, while `src/app/` still contains only a placeholder root `index.tsx` screen. Building the responsive 4-destination navigation shell (`app-shell`) completes Phase 1 and provides a unified mobile and desktop-web frame with shared screen layout, safe-area clearance, ambient glow, and localized navigation before Phase 2-3 features plug in.

## What Changes

- Define the responsive viewport breakpoint classification (`mobile < 768px`, `tablet 768-1023px`, `desktop >= 1024px`) in `src/constants/breakpoints.ts` and `src/hooks/use-viewport-layout.ts`, and place the canonical 4-destination navigation registry (`Overview`, `Portfolio`, `Maturities`, `Settings`) and shell layout constants in `src/features/app-shell/constants/` (`navigation.ts`, `layout.ts`).
- Replace the single placeholder `src/app/index.tsx` with an Expo Router `(tabs)` route group (`src/app/(tabs)/_layout.tsx`, `index.tsx`, `portfolio.tsx`, `maturities.tsx`, `settings.tsx`), update `src/app/_layout.tsx` to host `(tabs)` and `+not-found` without duplicate headers, and add `src/app/+not-found.tsx` for unknown URL recovery.
- Build the adaptive navigation shell under `src/features/app-shell/components/` using `expo-router/ui` (`Tabs`, `TabList`, `TabTrigger`, `TabSlot`): a floating glass bottom navigation bar (`bottom-navigation.tsx`) on viewports narrower than `1024px` (`!isDesktop`) and a fixed left sidebar (`sidebar.tsx`, `228px`) with brand header and live display currency / manual FX summary footer on desktop viewports (`>= 1024px`).
- Build reusable `AmbientGlow` and `ScreenContainer` (standardized standalone title header, optional subtitle/actions/banner slots, responsive padding, max-width, and bottom-bar safe clearance), and render plain localized `Text` placeholders inside `ScreenContainer` for the 4 initial screens.
- Add shell and not-found localization keys to `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts`.
- Add unit tests for navigation/breakpoint invariants and shell route/i18n parity.

## Capabilities

### New Capabilities

- `app-shell`: Responsive 4-destination navigation shell (compact floating bottom navigation and desktop left sidebar), Expo Router `(tabs)` and `+not-found` routing structure, reusable screen container with safe-area/bottom-bar clearance and ambient top glow, live settings summary in desktop sidebar, and localized `en`/`ru` navigation chrome.

### Modified Capabilities

<!-- None. Builds on existing design-system, i18n, currency, ui-stack, and testing capabilities without changing their contracts. -->

## Impact

- **Routing**: Modifies `src/app/_layout.tsx`; removes `src/app/index.tsx`; adds `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/index.tsx`, `src/app/(tabs)/portfolio.tsx`, `src/app/(tabs)/maturities.tsx`, `src/app/(tabs)/settings.tsx`, `src/app/+not-found.tsx`.
- **Shell, Breakpoints & Feature Module**: Adds `src/constants/breakpoints.ts`, `src/hooks/use-viewport-layout.ts`, `src/hooks/use-viewport-layout.test.ts`, and `src/features/app-shell/` (`constants/navigation.ts`, `constants/navigation.test.ts`, `constants/layout.ts`, `constants/layout.test.ts`, `components/ambient-glow.tsx`, `components/nav-items.tsx`, `components/bottom-navigation.tsx`, `components/sidebar.tsx`, `components/responsive-tabs-shell.tsx`, `components/screen-container.tsx`).
- **Localization & Tests**: Updates `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts`; adds `tests/app-shell-routes.test.ts`.
- **Dependencies**: None (uses already-installed `expo-router`, `lucide-react-native`, `react-native-svg`, `react-native-safe-area-context`, `uniwind`, and `zustand`).

## Out of Scope

- Simulation engine, portfolio Zustand store, or persisted Working Draft / Saved Baseline state (Phase 2).
- Interactive Working Draft bar behavior (`draft-controls-ui`, Phase 3) - `ScreenContainer` only exposes a top banner slot for future integration.
- Feature screen content: Hero KPI card, charts, instruments CRUD, cash flows, maturity calendar, calculation mode toggles, and settings/backup forms (Phase 3-5).
- Hardcoded or fake portfolio figures inside placeholder screens or the desktop sidebar footer (sidebar footer shows only live `displayCurrency` and manual FX from `useSettingsStore`, leaving portfolio anchor date for Phase 2-3).
- Light theme, theme switcher, or custom native splash/tab-bar modules beyond existing dependencies.
