# Tasks

## 1. Breakpoints, Shell Constants & i18n Keys

- [ ] 1.1 Create `src/constants/breakpoints.ts` (`TABLET_BREAKPOINT`, `DESKTOP_BREAKPOINT`) and `src/hooks/use-viewport-layout.ts` (`getViewportLayout`, `useViewportLayout`) with unit tests in `src/hooks/use-viewport-layout.test.ts`; create `src/features/app-shell/constants/navigation.ts` (`APP_NAV_ITEMS`) and `src/features/app-shell/constants/layout.ts` (`SIDEBAR_WIDTH`, `BOTTOM_NAV_HEIGHT`, `BOTTOM_NAV_BOTTOM_OFFSET`, `BOTTOM_NAV_CONTENT_GAP`, `WORKSPACE_MAX_WIDTH`, `getBottomNavClearance`) with unit tests in `src/features/app-shell/constants/navigation.test.ts` and `src/features/app-shell/constants/layout.test.ts`; add `shell.*` and `notFound.*` keys to `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts`. Verify with `npm run check` and `npm test`.

## 2. Ambient Glow & Screen Container

- [ ] 2.1 Create `src/features/app-shell/components/ambient-glow.tsx` and `src/features/app-shell/components/screen-container.tsx` using single-source Uniwind tokens, `useCSSVariable`, `react-native-svg`, and `useSafeAreaInsets`. Verify with `npm run check` and `npm test`.

## 3. Adaptive Bottom Navigation & Sidebar Shell

- [ ] 3.1 Create `src/features/app-shell/components/bottom-navigation.tsx`, `src/features/app-shell/components/sidebar.tsx` (wired to live `useDisplayCurrency` and `useFxRates`), and `src/features/app-shell/components/responsive-tabs-shell.tsx` using `expo-router/ui`. Verify with `npm run check` and `npm test`.

## 4. Expo Router `(tabs)` Routes & Not-Found Recovery

- [ ] 4.1 Update `src/app/_layout.tsx` (headerless root `Stack` with themed background), remove obsolete `src/app/index.tsx`, and create `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/index.tsx`, `src/app/(tabs)/portfolio.tsx`, `src/app/(tabs)/maturities.tsx`, `src/app/(tabs)/settings.tsx` (with plain localized `Text` placeholders inside `ScreenContainer`), and `src/app/+not-found.tsx`. Verify with `npm run check` and `npm test`.

## 5. Route Invariants Test & Full Web Export Verification

- [ ] 5.1 Add `tests/app-shell-routes.test.ts` verifying route file structure, absence of conflicting root `src/app/index.tsx`, and `en`/`ru` key coverage for all navigation/shell strings; run `npm run check`, `npm test`, and `npx expo export --platform web` to verify zero errors across static checks and client-side SPA web bundling.
