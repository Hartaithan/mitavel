# Tasks

## 1. Author Design System, Shared Tokens, and Overview Mockup (Visual Review Gate)

- [x] 1.1 Create `design/tokens.css` (single-source `:root` Nocturnal Cobalt dark-only color and gradient tokens) and `design/DESIGN.md` (complete design system specification: Nocturnal Cobalt visual direction, palette/token reference, ambient glow & hero gradient, `Inter` typography & `tabular-nums`, `en`/`ru` & `RUB`/`USD` numeric/currency formatting rules, `lucide-react-native` icons, surface/chip/draft-bar/empty/error patterns, 4 SVG+D3 chart specs, 4-destination navigation, and mobile + desktop web responsive layout rules), then verify `npm run check` passes.
- [x] 1.2 Create reusable zero-server mockup infrastructure in `design/mockups/shared/` (`theme.js` injecting Tailwind v4 `@theme inline` mapped from `../../tokens.css`, and `kit.js` providing shared Mobile/Desktop Web viewport switcher, phone frame, floating glass 4-tab bottom nav, desktop left sidebar, ambient cobalt top glow SVG, Working Draft bar, Lucide-style inline SVG icons, and anonymized canonical scenario data) plus the single-file overview mockup `design/mockups/overview/index.html` using Tailwind CSS v4 CDN and direct `<link rel="stylesheet" href="../../tokens.css">` (no language toggle; includes hero card, Core Mode toggles with live deltas, projection chart, semicircle expense-coverage gauge, comparative monthly income bars, upcoming maturities, and instrument list with micro-sparklines); pause for user visual review and fold any feedback into `design/tokens.css`, `design/DESIGN.md`, `design/mockups/overview/index.html`, and `docs/product.md` before wiring tokens into `src/`, then verify `npm run check` passes.

## 2. Wire Single-Source CSS Tokens into Uniwind and Theme Consumers

- [x] 2.1 Update `src/global.css` to `@import "../design/tokens.css"`, declare `@theme static` mapping all semantic color tokens to `var(--token-*)` alongside per-weight `Inter` font-family tokens (regenerating `src/uniwind-types.d.ts` if needed), and add `tests/theme-tokens.test.ts` validating that every `--token-*` referenced by `src/global.css` exists in `design/tokens.css` with dark-only invariants; verify `npm run check` and `npm test` pass.
- [x] 2.2 Update `src/ui/calendar.tsx` to read navigation arrow `tintColor` via Uniwind `useCSSVariable("--color-foreground")` instead of hardcoded `"#fafafa"`, keeping CLI-generated `src/ui/` primitives untouched; verify `npm run check` and `npm test` pass.

## 3. Install and Wire Inter Font, Lucide Icons, and Root Navigation Theme

- [x] 3.1 Install `@expo-google-fonts/inter` (via `npx expo install`) and `lucide-react-native`, then verify `npm run check` passes.
- [x] 3.2 Update `src/app/_layout.tsx` to load `Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, and `Inter_700Bold` via `useFonts`, coordinate `SplashScreen.preventAutoHideAsync()` / `hideAsync()` safely on both load completion and error, and derive the Expo Router `ThemeProvider` dark theme dynamically from `src/global.css` via `useCSSVariable`; update `app.json` `expo-splash-screen` `backgroundColor` to `"#07090F"`; verify `npm run check` and `npm test` pass.

## 4. Final Documentation Sync and Cross-Platform Build Verification

- [x] 4.1 Verify `design/tokens.css`, `design/DESIGN.md`, `design/mockups/overview/index.html`, `docs/product.md`, and `docs/roadmap.md` are fully synchronized after mockup review, run `npm run check`, `npm test`, and `npx expo export --platform web` to verify clean SPA web bundling with zero errors, and provide a manual Native/Web visual verification checklist.
