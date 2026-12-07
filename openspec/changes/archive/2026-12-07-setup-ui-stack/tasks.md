# Tasks

## 1. Expo Dark-Only and Client-Side Web Configuration

- [x] 1.1 Update `app.json` to set `expo.userInterfaceStyle` to `"dark"` and `expo.web.output` to `"single"`, then verify `npm run check` passes.

## 2. Uniwind and Tailwind CSS v4 Setup

- [x] 2.1 Install `uniwind` and `tailwindcss`, create `metro.config.js` wrapping `getDefaultConfig(__dirname)` with `withUniwindConfig` (`cssEntryFile: "./src/global.css"`, `dtsFile: "./src/uniwind-types.d.ts"`), and verify `npm run check` passes.
- [x] 2.2 Update `src/global.css` with `@import "tailwindcss";`, `@import "uniwind";`, preserved `--font-*` variables, and minimal dark-only semantic placeholder tokens under `@theme`; ignore `src/uniwind-types.d.ts` in `eslint.config.js` `globalIgnores`, ensure `tsconfig.json` covers it, generate/commit initial `src/uniwind-types.d.ts`, and verify `npm run check` passes.

## 3. React Native Reusables Foundation and Root Layout

- [x] 3.1 Install `@rn-primitives/portal`, `@rn-primitives/slot`, `class-variance-authority`, and `cn`; create `components.json` mapped to `src/global.css`, `@/ui`, `@/components`, `@/utils/styles`, `@/utils`, and `@/hooks`; create `src/utils/styles.ts` re-exporting `cn` from `"cn"`; verify `npm run check` passes.
- [x] 3.2 Update `src/app/_layout.tsx` to call `Uniwind.setTheme("dark")`, wrap the root tree in `withUniwind(GestureHandlerRootView)`, `SafeAreaProvider`, and `ThemeProvider` (`DarkTheme` from `expo-router`), render `<StatusBar style="light" />` and `<Stack />`, and mount `<PortalHost />` as the final child; verify `npm run check` passes.
- [x] 3.3 Install `src/ui/text.tsx` and `src/ui/button.tsx` via `npx @react-native-reusables/cli@latest add text button --styling-library uniwind`, keep the generated files untouched (formatting only), add an ESLint override disabling `func-style` and `no-restricted-syntax` for `src/ui/**/*.{ts,tsx}` in `eslint.config.js`, and verify `npm run check` passes.

## 4. Charting Stack (react-native-svg + D3)

- [x] 4.1 Install `react-native-svg` via `npx expo install react-native-svg` along with `d3-shape`, `d3-scale`, `@types/d3-shape`, and `@types/d3-scale`, then verify `npm run check` passes.

## 5. Calendar Date Picker (react-native-ui-datepicker)

- [x] 5.1 Install `react-native-ui-datepicker` and `dayjs`, then verify `npm run check` passes.
- [x] 5.2 Install RNR `popover` and `input` (`@rn-primitives/popover`, `src/ui/popover.tsx`, `src/ui/native-only-animated-view.tsx`, `src/ui/input.tsx`), add missing dark-only placeholder tokens (`popover`, `accent`, `input`, `ring`) to `src/global.css`, create reusable `src/ui/calendar.tsx` (`Calendar`) and `src/ui/date-picker.tsx` (`DatePicker`, trigger styled like `Input`) primitives with customization props and `YYYY-MM-DD` handling, and verify `npm run check` passes.

## 6. Cross-Platform Verification Screen and Build Checks

- [x] 6.1 Replace `src/app/index.tsx` with a minimal responsive dark-only verification screen rendering RNR `Text`/`Button`, a sample `react-native-svg` + `d3-shape`/`d3-scale` line chart using anonymized synthetic series data, and the reusable `Calendar` and `DatePicker` primitives from `@/ui` displaying selected dates as `YYYY-MM-DD`; verify `npm run check` passes (verified on Native and Web, then reverted to keep temporary demo code out of the repo).
- [x] 6.2 Run `npx expo export --platform web` to verify client-side SPA web bundling succeeds with zero errors, and provide a manual Native (iOS/Android) + Web runtime verification checklist for the user.
