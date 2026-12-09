# Proposal

## Why

Phase 1 items 1 and 2 (`setup-ui-stack` and `setup-testing`) established the cross-platform Expo UI and testing foundations using temporary neutral zinc placeholder tokens, with no authoritative design specification (`design/DESIGN.md`), no single-source CSS token file, no loaded cross-platform font with tabular numerals, and no icon library. Defining the Nocturnal Cobalt design system and validating it visually on a standalone, zero-server overview screen mockup (`design/mockups/overview/index.html`) before wiring tokens into code lets us verify hierarchy, palette, and charts early, fold any adjustments back into `design/DESIGN.md`, `design/tokens.css`, and `docs/product.md`, and establish a verified foundation before `i18n-and-currency` and `app-shell`.

## What Changes

- Author `design/tokens.css` as the single source of truth for all Nocturnal Cobalt dark-only color and gradient tokens (plain CSS `:root` custom properties, shared directly by both `src/global.css` and HTML mockups with zero duplicate TypeScript color maps).
- Author `design/DESIGN.md` as the authoritative design system specification for Mitavel (dark-only Nocturnal Cobalt palette and semantic roles, ambient top glow and hero gradient specs, `Inter` typography scale and `tabular-nums` rules, `en`/`ru` and `RUB`/`USD` numeric/currency formatting rules, `lucide-react-native` iconography guidelines, component surface/chip/draft-bar/empty/error patterns, 4 `react-native-svg` + D3 chart specifications, 4-destination navigation architecture, and mobile + desktop web responsive layout rules).
- Create reusable zero-server mockup infrastructure under `design/mockups/shared/` (`theme.js` and `kit.js`) and a single-file overview mockup `design/mockups/overview/index.html` (with built-in Mobile / Desktop Web viewport switcher) using Tailwind CSS v4 CDN and direct `<link rel="stylesheet" href="../../tokens.css">`, displaying the anonymized canonical scenario from `docs/product.md` without language toggles, with a mandatory visual review gate to refine `design/DESIGN.md`, `design/tokens.css`, `design/mockups/overview/index.html`, and `docs/product.md` before wiring tokens into `src/`.
- Update `src/global.css` to `@import "../design/tokens.css"` and map every semantic color token in `@theme static` alongside per-weight `Inter` font-family tokens, and add `tests/theme-tokens.test.ts` to verify single-source CSS token parity and dark-only invariants.
- Install `@expo-google-fonts/inter` and `lucide-react-native`, wire `Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, and `Inter_700Bold` font loading with safe `SplashScreen` coordination and Uniwind `useCSSVariable`-driven `ThemeProvider` in `src/app/_layout.tsx`, update `app.json` `expo-splash-screen` `backgroundColor` to `#07090F`, and update `src/ui/calendar.tsx` to read `tintColor` via `useCSSVariable("--color-foreground")` instead of hardcoded `"#fafafa"`.
- Merge `design-system` and `key-overview-mockups` in `docs/roadmap.md` Phase 1 (renumbering subsequent items so `i18n-and-currency` is item 4 and `app-shell` is item 5).

## Capabilities

### New Capabilities

- `design-system`: Authoritative dark-only Nocturnal Cobalt design specification (`design/DESIGN.md`), single-source CSS tokens (`design/tokens.css` -> `src/global.css`), reusable zero-server overview mockup validation (`design/mockups/shared/` + `design/mockups/overview/index.html`), Uniwind `useCSSVariable` runtime consumption, cross-platform `Inter` font loading with tabular numerals, `lucide-react-native` icon readiness, financial readability/localization/accessibility invariants, and roadmap synchronization.

### Modified Capabilities

<!-- None. Existing ui-stack and testing requirements remain unchanged; design-system builds on top of them. -->

## Impact

- **Dependencies**: Adds `@expo-google-fonts/inter` and `lucide-react-native` to `package.json`.
- **Documentation & Mockups**: Creates `design/tokens.css`, `design/DESIGN.md`, `design/mockups/shared/theme.js`, `design/mockups/shared/kit.js`, and `design/mockups/overview/index.html`; updates `docs/roadmap.md` (and `docs/product.md` if mockup review uncovers UX or data requirements).
- **Configuration**: Updates `app.json` (`expo-splash-screen` `backgroundColor`).
- **Source & Tests**: Updates `src/global.css`, `src/app/_layout.tsx`, and `src/ui/calendar.tsx` (and regenerates `src/uniwind-types.d.ts` if needed); creates `tests/theme-tokens.test.ts`.

## Out of Scope

- Mockups for secondary feature screens (instrument CRUD forms, cash-flow editors, detailed maturity planner, settings/backup - scoped to Phase 3-5 UI slices).
- Runtime i18n dictionaries, `Intl.PluralRules` / `Intl.NumberFormat` utilities, and currency/FX registry (`i18n-and-currency`, Phase 1 item 4).
- Language toggle controls inside static HTML mockups.
- Navigation shell, floating mobile bottom bar, desktop left sidebar, and screen routing structure (`app-shell`, Phase 1 item 5).
- Feature screens, interactive SVG+D3 chart components, and simulation engine / Zustand store (Phase 2 and Phase 3).
- Modifying CLI-generated React Native Reusables primitives (`src/ui/text.tsx`, `src/ui/button.tsx`, `src/ui/input.tsx`, `src/ui/popover.tsx`).
- Light theme, adaptive system theme tracking, or any theme switcher UI (out of scope for MVP).
