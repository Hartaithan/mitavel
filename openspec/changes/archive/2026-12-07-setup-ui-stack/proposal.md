# Proposal

## Why

Mitavel currently sits on the default Expo starter template with `userInterfaceStyle: "automatic"`, `web.output: "server"`, and raw `StyleSheet` styling. Setting up the Phase 1 foundation UI stack now (before authoring `design/DESIGN.md`, the app shell, and feature screens) validates cross-platform compatibility of Uniwind, React Native Reusables, `react-native-svg` + D3, and `react-native-ui-datepicker` on Expo SDK 58 / React 19 across Native and client-side SPA Web.

## What Changes

- Configure `app.json` for dark-only UI (`userInterfaceStyle: "dark"`) and local-first client-side web output (`web.output: "single"`).
- Install and configure Uniwind with Tailwind CSS v4 (`metro.config.js` wrapped via `withUniwindConfig`, `src/global.css` entry with neutral dark-only placeholder semantic tokens, generated `src/uniwind-types.d.ts` typing, and runtime dark-theme lock via `Uniwind.setTheme("dark")`).
- Install and configure React Native Reusables (`components.json` aligned with `src/ui/` and `src/utils/styles.ts`, `cn` class helper, root `SafeAreaProvider` / `ThemeProvider` (`DarkTheme`) / `<StatusBar style="light" />` / `<PortalHost />` wiring in `src/app/_layout.tsx`, and CLI-generated `Text`, `Button`, `Input`, and `Popover` primitives in `src/ui/`).
- Install cross-platform SVG charting dependencies (`react-native-svg`, `d3-shape`, `d3-scale`, and TypeScript definitions) ready for iOS, Android, and Web without Skia/WASM overhead.
- Install cross-platform calendar date picker dependencies (`react-native-ui-datepicker` and `dayjs`) and build reusable dark-only `Calendar` (`src/ui/calendar.tsx`) and `DatePicker` (`src/ui/date-picker.tsx`) primitives styled via Uniwind `classNames` (with `styles` prop fallback for navigation arrows).
- Temporarily replaced `src/app/index.tsx` with a responsive dark-only stack verification screen exercising Uniwind + RNR `Text`/`Button`, a sample `react-native-svg` + D3 curve, and an interactive `react-native-ui-datepicker` emitting `YYYY-MM-DD` dates for manual Native/Web verification, then reverted `src/app/index.tsx` to its minimal placeholder so no temporary demo code remains in the repository.

## Capabilities

### New Capabilities

- `ui-stack`: Foundation UI stack covering dark-only Expo runtime, single-page client web output, Uniwind compilation pipeline, React Native Reusables primitives and root portal host, SVG+D3 charting readiness, and cross-platform calendar date picker integration.

### Modified Capabilities

<!-- None. No existing specs exist in openspec/specs/. -->

## Impact

- **Dependencies**: Adds `uniwind`, `tailwindcss`, `@rn-primitives/popover`, `@rn-primitives/portal`, `@rn-primitives/slot`, `class-variance-authority`, `cn`, `react-native-svg`, `d3-shape`, `d3-scale`, `@types/d3-shape`, `@types/d3-scale`, `react-native-ui-datepicker`, and `dayjs`.
- **Configuration**: Modifies `app.json`, `eslint.config.js`, and `tsconfig.json` (and `.gitignore` if needed); creates `metro.config.js` and `components.json`.
- **Source Code**: Updates `src/global.css` and `src/app/_layout.tsx`; adds `src/utils/styles.ts`, `src/ui/text.tsx`, `src/ui/button.tsx`, `src/ui/input.tsx`, `src/ui/popover.tsx`, `src/ui/native-only-animated-view.tsx`, `src/ui/calendar.tsx`, `src/ui/date-picker.tsx`, and generated `src/uniwind-types.d.ts`.

## Out of Scope

- Unit test runner, `tests/` scaffold, and test scripts (`setup-testing`, Phase 1 item 2).
- Final visual design tokens, color palette, typography scale, and `design/DESIGN.md` (`design-system`, Phase 1 item 3) - only minimal neutral dark-only placeholder tokens are included here.
- Screen mockups in `design/mockups/` (`key-overview-mockups`, Phase 1 item 4).
- Localization dictionaries (`en`/`ru`), Russian calendar locale wiring, and currency/FX registry (`i18n-and-currency`, Phase 1 item 5).
- Navigation shell, tabs, and screen routing structure (`app-shell`, Phase 1 item 6).
- Light theme, system theme following, or a theme switcher (explicitly out of scope for MVP).
- Icon library selection (deferred to `design-system` / `app-shell`).
- Simulation engine, Zustand store, Zod schemas, and local persistence (Phase 2).
