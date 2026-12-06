# Tasks

## 1. Expo Dark-Only and Client-Side Web Configuration

- [ ] 1.1 Update `app.json` to set `expo.userInterfaceStyle` to `"dark"` and `expo.web.output` to `"single"`, then verify `npm run check` passes.

## 2. Uniwind and Tailwind CSS v4 Setup

- [ ] 2.1 Install `uniwind` and `tailwindcss`, create `metro.config.js` wrapping `getDefaultConfig(__dirname)` with `withUniwindConfig` (`cssEntryFile: "./src/global.css"`, `dtsFile: "./src/uniwind-types.d.ts"`), and verify `npm run check` passes.
- [ ] 2.2 Update `src/global.css` with `@import "tailwindcss";`, `@import "uniwind";`, preserved `--font-*` variables, and minimal dark-only semantic placeholder tokens under `@layer theme` / `@variant dark`; ignore `src/uniwind-types.d.ts` in `eslint.config.js` `globalIgnores`, ensure `tsconfig.json` covers it, generate/commit initial `src/uniwind-types.d.ts`, and verify `npm run check` passes.

## 3. React Native Reusables Foundation and Root Layout

- [ ] 3.1 Install `@rn-primitives/portal`, `@rn-primitives/slot`, `class-variance-authority`, and `cn`; create `components.json` mapped to `src/global.css`, `@/ui`, `@/components`, `@/utils/cn`, and `@/hooks`; create `src/utils/cn.ts` re-exporting `cn` from `"cn"`; verify `npm run check` passes.
- [ ] 3.2 Update `src/app/_layout.tsx` to call `Uniwind.setTheme("dark")`, wrap the root tree in `GestureHandlerRootView`, `SafeAreaProvider`, and `ThemeProvider` (`DarkTheme`), render `<StatusBar style="light" />` and `<Stack />`, and mount `<PortalHost />` as the final child; verify `npm run check` passes.
- [ ] 3.3 Implement minimal baseline React Native Reusables primitives `src/ui/text.tsx` and `src/ui/button.tsx` using arrow functions, `cva`, `cn`, and Uniwind semantic classes; verify `npm run check` passes.

## 4. Charting Stack (react-native-svg + D3)

- [ ] 4.1 Install `react-native-svg` via `npx expo install react-native-svg` along with `d3-shape`, `d3-scale`, `@types/d3-shape`, and `@types/d3-scale`, then verify `npm run check` passes.

## 5. Calendar Date Picker (react-native-ui-datepicker)

- [ ] 5.1 Install `react-native-ui-datepicker` and `dayjs`, then verify `npm run check` passes.

## 6. Cross-Platform Verification Screen and Build Checks

- [ ] 6.1 Replace `src/app/index.tsx` with a minimal responsive dark-only verification screen rendering RNR `Text`/`Button`, a sample `react-native-svg` + `d3-shape`/`d3-scale` line chart using anonymized synthetic series data, and an interactive `react-native-ui-datepicker` (`mode="single"`) styled with Uniwind `classNames` (using `styles` fallback only if a slot ignores `classNames`) that displays the selected date as `YYYY-MM-DD`; verify `npm run check` passes.
- [ ] 6.2 Run `npx expo export --platform web` to verify client-side SPA web bundling succeeds with zero errors, and provide a manual Native (iOS/Android) + Web runtime verification checklist for the user.
