# Mitavel Design System - Nocturnal Cobalt

> [!NOTE]
> This specification is the authoritative visual and UX reference for Mitavel across iOS, Android, and Web. All color and gradient values live in [`design/tokens.css`](./tokens.css) as the single source of truth.

## 1. Visual Direction ("Nocturnal Cobalt")

Mitavel uses a calm nocturnal fintech visual language designed for clarity over fixed-income projections without visual noise:

- **Obsidian Depth, Not Pure Black**: Deep slate-obsidian backgrounds (`#07090F`) eliminate OLED harshness while giving crisp separation between canvas, inset wells, cards, and elevated popovers.
- **Focused Cobalt Luminance**: A single saturated cobalt-periwinkle hero card and soft atmospheric top radial glow anchor hierarchy on the primary projection KPIs, while secondary cards stay quiet with hairline borders.
- **High-Contrast Inverse Active Pills**: Active filter tabs and horizon selectors use inverse white (`#F8FAFC` fill, `#07090F` text) for instant scannability.
- **Dark-Only Policy**: Mitavel is strictly dark-only (`userInterfaceStyle: "dark"` in `app.json`). Light themes, adaptive system theme tracking, and theme switchers are out of scope for MVP.
- **Single-Source Token Architecture**:
  - `design/tokens.css` defines plain CSS `:root` `--token-*` custom properties with zero `@import` or Tailwind/Uniwind directives.
  - `src/global.css` imports `../design/tokens.css` and maps semantic `--color-*` tokens inside `@theme static` so Uniwind preserves every variable in its runtime store.
  - Non-class consumers (Expo Router `ThemeProvider`, `Calendar` arrow `tintColor`, `react-native-svg` chart props, and `lucide-react-native` icon props) read values via Uniwind `useCSSVariable("--color-...")`.
  - No duplicate TypeScript color maps (`src/constants/theme.ts` must not exist). The sole static native exception is `app.json` (`expo-splash-screen.backgroundColor: "#07090F"`), read before JS/CSS initializes.

---

## 2. Color System & Token Reference

### Surfaces & Canvas Hierarchy

| CSS Token                      | Uniwind Variable               | Value     | Role & Usage                                                    |
| :----------------------------- | :----------------------------- | :-------- | :-------------------------------------------------------------- |
| `--token-background`           | `--color-background`           | `#07090F` | Root screen canvas across Mobile and Web                        |
| `--token-sidebar`              | `--color-sidebar`              | `#0A0D16` | Fixed desktop web left navigation rail (`228px`)                |
| `--token-surface-inset`        | `--color-surface-inset`        | `#0D1018` | Recessed KPI wells, chart plot backgrounds, subtle table bands  |
| `--token-card`                 | `--color-card`                 | `#121622` | Primary card surface (`rounded-[20px]`, `1px` hairline border)  |
| `--token-card-foreground`      | `--color-card-foreground`      | `#F8FAFC` | Primary text inside cards                                       |
| `--token-popover`              | `--color-popover`              | `#171C2B` | Elevated popovers, datepicker dropdown, chart scrubber tooltips |
| `--token-popover-foreground`   | `--color-popover-foreground`   | `#F8FAFC` | Text inside popovers and tooltips                               |
| `--token-secondary`            | `--color-secondary`            | `#1C2233` | Inactive filter pills, secondary buttons                        |
| `--token-secondary-foreground` | `--color-secondary-foreground` | `#F8FAFC` | Text on secondary surfaces                                      |
| `--token-muted`                | `--color-muted`                | `#1C2233` | Muted containers, progress track backgrounds                    |
| `--token-muted-foreground`     | `--color-muted-foreground`     | `#8D98B2` | Field labels, timestamps, axis ticks, inactive nav icons        |
| `--token-accent`               | `--color-accent`               | `#1C2233` | Hover/pressed wells, calendar today highlight                   |
| `--token-accent-foreground`    | `--color-accent-foreground`    | `#F8FAFC` | Text on accent surfaces                                         |

### Borders & Inputs

| CSS Token               | Uniwind Variable        | Value                       | Role & Usage                                                            |
| :---------------------- | :---------------------- | :-------------------------- | :---------------------------------------------------------------------- |
| `--token-border`        | `--color-border`        | `#22293C`                   | Crisp `1px` hairline structural dividers, sidebar border, input borders |
| `--token-border-subtle` | `--color-border-subtle` | `rgba(255, 255, 255, 0.07)` | Translucent card perimeter stroke without heavy drop shadows            |
| `--token-input`         | `--color-input`         | `#22293C`                   | Form input border and well border                                       |

### Typography Foregrounds

| CSS Token                      | Uniwind Variable               | Value     | Role & Usage                                                                                              |
| :----------------------------- | :----------------------------- | :-------- | :-------------------------------------------------------------------------------------------------------- |
| `--token-foreground`           | `--color-foreground`           | `#F8FAFC` | Primary headings, KPI integer figures, active labels                                                      |
| `--token-foreground-secondary` | `--color-foreground-secondary` | `#CBD5E1` | Secondary body copy and supporting descriptions                                                           |
| `--token-subtle-foreground`    | `--color-subtle-foreground`    | `#636E88` | Muted fractional decimals, tertiary captions, subtle axis hints only (never for primary interactive text) |

### Brand, Interactive & Inverse Active Pills

| CSS Token                        | Uniwind Variable                 | Value     | Role & Usage                                                                                                   |
| :------------------------------- | :------------------------------- | :-------- | :------------------------------------------------------------------------------------------------------------- |
| `--token-primary`                | `--color-primary`                | `#2F62E8` | Primary CTA buttons, `Save baseline`, selected calendar date (`5.22:1` contrast with `#FFFFFF`, WCAG AA)       |
| `--token-primary-foreground`     | `--color-primary-foreground`     | `#FFFFFF` | Text and icons on `--token-primary`                                                                            |
| `--token-ring`                   | `--color-ring`                   | `#5B8BFF` | Web keyboard focus ring (`focus-visible:ring-ring`) and luminous highlight                                     |
| `--token-chip-active`            | `--color-chip-active`            | `#F8FAFC` | High-contrast inverse white active pill for horizon selectors (`1Y`/`18M`/`3Y`/`5Y`), range tabs, filter chips |
| `--token-chip-active-foreground` | `--color-chip-active-foreground` | `#07090F` | Text inside inverse white active pills (`18.9:1` contrast)                                                     |

> [!IMPORTANT]
> Role separation is intentional: `--token-primary` (`#2F62E8`) is reserved for solid interactive buttons and active form selections to guarantee WCAG AA contrast with `#FFFFFF` text; `--token-chart-nominal` (`#5B8BFF`) is reserved for luminous chart strokes and focus rings; `--token-chip-active` (`#F8FAFC`) is reserved for inverse active filter/horizon pills.

### Financial Semantics & Non-Color-Only Rules

| CSS Token                        | Uniwind Variable                 | Value                       | Role & Usage                                                                                                          |
| :------------------------------- | :------------------------------- | :-------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| `--token-positive`               | `--color-positive`               | `#34D399`                   | Positive yield, compounding gain, monthly surplus, on-track status                                                    |
| `--token-positive-muted`         | `--color-positive-muted`         | `rgba(52, 211, 153, 0.14)`  | Subtle pill/banner background for positive states                                                                     |
| `--token-destructive`            | `--color-destructive`            | `#EF4444`                   | Destructive actions, errors, uncovered tax/expense shortfalls                                                         |
| `--token-destructive-foreground` | `--color-destructive-foreground` | `#FFFFFF`                   | Text on destructive buttons (RNR `destructive` button uses `dark:bg-destructive/60` with white text for AA+ contrast) |
| `--token-negative`               | `--color-negative`               | `#F06464`                   | Negative income delta, tax drag, maturity income drop-off                                                             |
| `--token-negative-muted`         | `--color-negative-muted`         | `rgba(240, 100, 100, 0.14)` | Subtle pill/banner background for negative deltas and shortfalls                                                      |
| `--token-warning`                | `--color-warning`                | `#F5B041`                   | Upcoming maturities, Working Draft unsaved state indicator                                                            |
| `--token-warning-muted`          | `--color-warning-muted`          | `rgba(245, 176, 65, 0.14)`  | Subtle pill/banner background for warnings and draft bar                                                              |

**Non-Color-Only Status Rule**: Never convey financial direction, shortfall, or unsaved state by color alone. Every semantic indicator must pair color with an explicit sign (`+` / `-`), text label (e.g., `On track`, `Shortfall`, `Unsaved draft changes`), or icon.

---

## 3. Atmospheric Glow, Hero KPI Card & Frosted Glass

### Ambient Top Glow

A soft radial cobalt wash anchored at top-center behind the screen header creates depth without competing with card legibility:

- Stops: `--token-glow-core` (`#2F66F6` at `0.34` opacity) -> `--token-glow-mid` (`#1B3FA8` at `0.16` opacity) -> `--token-glow-outer` (`#0D1938` at `0.06` opacity) -> `transparent` at `68%` radius.
- Implementation: `react-native-svg` `<RadialGradient>` in the app (no `expo-linear-gradient` dependency) and inline `<svg>` in HTML mockups.

### Hero KPI Card

The primary overview hero card presents the **current total portfolio value** (independent of the forecast horizon selected in `Projection`), paired with current monthly passive income and quick actions:

- **Container**: `rounded-[24px]`, deep nocturnal cobalt gradient rendered via `react-native-svg` (`<Svg>` + `<LinearGradient>` `--token-hero-start: #12265E` -> `--token-hero-mid: #1B3B8C` -> `--token-hero-end: #2952BA` + subtle top `<RadialGradient>`, no `expo-linear-gradient` dependency), `1px` border (`--token-hero-border: rgba(147, 184, 255, 0.24)`), `20px` padding. Guarantees `>= 6.6:1` contrast for `#FFFFFF` text even at the brightest stop.
- **Anatomy**:
  1. Top label (`13px`, `rgba(226, 236, 255, 0.84)`), e.g., `Total portfolio`, paired with an instrument count badge (`6 instruments`).
  2. Primary KPI integer (`36-40px`, `Inter_700Bold`, `#FFFFFF`, `tabular-nums`, e.g., `4,500,000`) paired with muted fractional decimals (`20px`, `Inter_600SemiBold`, `--token-hero-decimal: rgba(226, 236, 255, 0.76)`).
  3. Explicit two-part current yield line directly below (`13px`, `Inter_500Medium`, `tabular-nums`, anchored to `calculationAnchorDate` and independent of horizon): current monthly passive income (`+44,446 RUB / mo now`, reacting to active Core Modes) paired with an adaptive effective yield readout using the exact Fisher equation chain (`nominal -> after-tax -> real`, explicitly signed when negative, e.g., `-1.73% real` in `--token-negative` or `+3.51% real` in `--token-positive`).
     - Desktop (`>= 1024px`): full modifier chain (`11.85% nominal -> 10.55% after-tax -> +3.51% real`).
     - Mobile (`390px`): prominent active effective rate + compact nominal reference (`from 11.85%`) with a tap-to-open yield breakdown popover displaying both the modifier chain and per-currency weighted rates (`RUB: 12.6% · USD: 4.5%`) when multiple currencies exist.
  4. 4-column quick-action row: `44px` circular buttons (`--token-hero-action: rgba(255, 255, 255, 0.11)` fill, `1px` `--token-hero-action-border: rgba(255, 255, 255, 0.16)` border, `20px` white outline icon) with `11px` centered label underneath (`Add Deposit`, `Cash Flow`, `Override`, `Rollover`).

### Frosted Glass Surfaces & Controls

- **Web**: `--token-glass-surface` (`rgba(18, 22, 34, 0.84)`) + `backdrop-blur-xl` + `1px` border `--token-glass-border` (`rgba(255, 255, 255, 0.10)`). Used for the `60px`-tall `rounded-full` floating mobile bottom navigation bar and chart scrubber tooltips (`--token-glass-tooltip: rgba(23, 28, 43, 0.92)`).
- **Native (iOS / Android)**: Without `expo-blur`, use `--token-glass-surface-native` (`rgba(18, 22, 34, 0.92)`) + `1px` border `--token-glass-border` so floating controls remain legible over scrolling content.
- **Circular Header Action Controls**: `36px` diameter (`min-w-[44px] min-h-[44px]` touch hit-slop), `--token-glass-control` (`rgba(255, 255, 255, 0.08)`) fill, `1px` `--token-glass-border` border.

---

## 4. Typography, Tabular Numerals & Numeric Formatting

### Font Family & Android Weight Tokens

Mitavel uses **`Inter`** across iOS, Android, and Web via `@expo-google-fonts/inter`. On Android, pairing a single family name with numeric `fontWeight` does not reliably resolve font weights, so `src/global.css` exposes explicit per-weight tokens:

| CSS Token              | Font Face           | Weight | Usage                                              |
| :--------------------- | :------------------ | :----- | :------------------------------------------------- |
| `--font-sans`          | `Inter_400Regular`  | `400`  | Body copy, descriptions, secondary metadata        |
| `--font-sans-medium`   | `Inter_500Medium`   | `500`  | Labels, pill text, nav items, delta lines          |
| `--font-sans-semibold` | `Inter_600SemiBold` | `600`  | Section titles, card headers, row amounts, buttons |
| `--font-sans-bold`     | `Inter_700Bold`     | `700`  | Hero KPI integers, screen titles, gauge headline   |

`src/global.css` keeps single font face names inside `@theme static` for Native (`iOS`/`Android`) and appends a web-only `:root { @variant web { ... } }` fallback stack (`ui-sans-serif, system-ui, sans-serif`) for browsers.

### Type Scale

| Role                    | Size / Line Height | Tracking  | Font Token             |
| :---------------------- | :----------------- | :-------- | :--------------------- |
| Hero KPI Integer        | `36-40px` / `44px` | `-0.03em` | `--font-sans-bold`     |
| Hero KPI Decimal        | `20px` / `26px`    | `-0.02em` | `--font-sans-semibold` |
| Screen Title            | `24px` / `30px`    | `-0.02em` | `--font-sans-bold`     |
| Section Header          | `16px` / `22px`    | `-0.01em` | `--font-sans-semibold` |
| Card KPI Value          | `20px` / `26px`    | `-0.02em` | `--font-sans-bold`     |
| Row Primary / Amount    | `14px` / `20px`    | `0em`     | `--font-sans-semibold` |
| Body / Control Label    | `13px` / `18px`    | `0em`     | `--font-sans-medium`   |
| Metadata / Timestamp    | `12px` / `16px`    | `0em`     | `--font-sans`          |
| Axis Tick / Micro Badge | `11px` / `14px`    | `0.01em`  | `--font-sans-medium`   |

### Tabular Numerals (`tabular-nums`)

Every financial amount, interest rate, percentage, delta, date, and chart axis tick **must** apply `tabular-nums` (`fontVariant: ["tabular-nums"]` in React Native / `font-variant-numeric: tabular-nums` on Web) so columns align vertically and figures never jitter during live recalculation or scrubbing.

### Localization (`en` / `ru`) & Currency (`RUB` / `USD`) Formatting

Examples use the anonymized canonical scenario from `docs/product.md` (`Bank A` - `Bank F`, `1 USD = 90 RUB`):

| Value Type          | English (`en`, default)                | Russian (`ru`)                         |
| :------------------ | :------------------------------------- | :------------------------------------- |
| Principal (RUB)     | `1,000,000.00 RUB`                     | `1\u00A0000\u00A0000,00\u00A0₽`        |
| Principal (USD)     | `$5,000.00` or `5,000.00 USD`          | `5\u00A0000,00\u00A0$`                 |
| Annual Rate         | `12.5% p.a.`                           | `12,5% годовых`                        |
| Monthly Delta       | `+44,446 RUB / mo`                     | `+44\u00A0446\u00A0₽ / мес`            |
| Negative / Tax Drag | `-4,889 RUB / mo`                      | `-4\u00A0889\u00A0₽ / мес`             |
| Calendar Date       | `Apr 30, 2027` (`2027-04-30` internal) | `30 апр. 2027` (`2027-04-30` internal) |

- Use non-breaking spaces (`\u00A0`) in `ru` thousand separators and before currency symbols so amounts never wrap mid-number.
- **Russian (`ru`) String Expansion Budget**: Russian labels are typically 20-30% longer than English equivalents. Buttons, mode toggles, filter chips, sidebar items, and the Working Draft bar must allow flexible wrapping or sufficient horizontal padding, and right-aligned numeric columns must use `shrink-0` so long labels never clip or push numbers off-screen.

---

## 5. Spacing, Radius & Border System

- **Spacing Scale**: `4px` base unit (`4`, `8`, `12`, `16`, `20`, `24`, `32`).
  - Screen horizontal padding: `16px` on Mobile, `24-32px` on Desktop Web.
  - Card internal padding: `16px` (compact cards/rows) or `20px` (hero and chart cards).
  - Vertical gap between cards/sections: `12-16px` on Mobile, `16-20px` bento gap on Desktop Web.
- **Border Radius**:
  - Hero KPI Card: `24px` (`--token-radius-hero` -> `rounded-hero`)
  - Primary Cards: `20px` (`--token-radius-card` -> `rounded-card`)
  - Inset Wells / Sub-cards: `14px` (`--token-radius-inset` -> `rounded-inset`)
  - Inputs / Standard Buttons: `12px` (`rounded-xl`)
  - Filter Chips / Horizon Pills / Floating Nav Bar: `9999px` (`rounded-full`)
- **Borders Over Heavy Shadows**: Prefer `1px` hairline borders (`--token-border` `#22293C` or `--token-border-subtle` `rgba(255, 255, 255, 0.07)`) for separation. Reserve soft elevation shadows strictly for floating bottom navigation and scrubber tooltips.

---

## 6. Iconography (`lucide-react-native`)

All outline icons use `lucide-react-native` backed by `react-native-svg`:

- **Stroke Width**: `1.75` default across cards, rows, inputs, and buttons; `1.5` for large (`>= 24px`) and navigation tab icons.
- **Sizes**:
  - `16px`: inline metadata badges, trend arrows, draft bar dot/icon, calendar chevrons.
  - `20px`: buttons, form inputs, hero quick-action circles, navigation tabs/sidebar items.
  - `24px`: empty-state emblems and modal headers.
- **Color Binding**: Use Tailwind `accent-*` / `text-*` where supported, or pass `useCSSVariable("--color-foreground")` / `useCSSVariable("--color-muted-foreground")` directly to the `color` prop.
- **Canonical Domain Mapping**:
  - Navigation: `LayoutGrid` (Overview), `Landmark` / `Wallet` (Portfolio), `CalendarClock` (Maturities), `SlidersHorizontal` (Settings).
  - Hero Quick Actions: `Plus` (Add Deposit), `ArrowLeftRight` (Cash Flow), `Sliders` (Override), `RefreshCw` (Rollover).
  - Modes & Draft: `Percent` (Tax), `TrendingDown` (Inflation), `Receipt` (Monthly Expenses), `AlertTriangle` / `RotateCcw` / `Save` (Working Draft).

---

## 7. Component & State Patterns

### Cards & Section Headers

- Section headers pair a `16px` `Inter_600SemiBold` title on the left with a muted `13px` `See all` (`--token-muted-foreground`) action on the right.
- Cards use `--token-card` (`#121622`), `1px` `--token-border-subtle`, and `rounded-[20px]`.

### Instrument & Maturity Rows

- Row height `56-64px` with `12px` vertical rhythm and hairline `--token-border` dividers (`opacity: 0.6`).
- Left: `36px` circular icon badge (`--token-secondary` `#1C2233` fill, `1px` `--token-border`, institution initials or instrument icon).
- Center: Instrument name (`14px` `Inter_600SemiBold` `--token-foreground`) + rate/maturity metadata (`12px` `--token-muted-foreground`, `tabular-nums`, e.g., `12.5% p.a. · Matures Apr 30, 2027`).
- Optional micro-chart (`44x18px` sparkline) or `4px` allocation bar.
- Right (`shrink-0`, right-aligned): Current balance (`14px` `Inter_600SemiBold`, `tabular-nums`) + signed monthly interest (`12px`, `--token-positive` or `--token-negative`, `tabular-nums`).

### Chips & Composable Core Mode Toggles

- **Horizon & Filter Chips**: Inactive uses `--token-secondary` (`#1C2233`) with `--token-muted-foreground`; active uses `--token-chip-active` (`#F8FAFC`) with `--token-chip-active-foreground` (`#07090F`). On Native (`iOS` / `Android`), `FilterChips` stay on a single-row horizontally scrollable `ScrollView` with momentum and `>= 44px` touch targets (accommodating longer `ru` labels without clipping); on Web, `FilterChips` wrap cleanly (`flex-wrap gap-2`) with pointer/hover affordances so desktop mouse users can reach every option without horizontal drag scrolling.
- **Overview Projection Modifiers Panel**: Single card directly below Hero containing a tactile `After-Tax` toggle switch with live monthly drag delta (`-4,889 RUB/mo`) and a 3-state `Inflation` segmented control (`Off` / `Official 6.8%` / `Personal 12.5%`) with live real-capital delta (`-470.7k real`), stacked cleanly in 2 rows so labels and signed `tabular-nums` deltas never clip at `390px`.
- **Monthly Expenses Anchor**: `Monthly Expenses` target stays anchored in the `Expense Coverage` card (with an `Edit` link to `Settings`) and exposes an inline target reference-line toggle (`Target 55k`) on the `Monthly` projection chart.

### Working Draft Dirty Bar

- Appears persistently at the top of the workspace (below header on Mobile, pinned in top utility bar on Desktop Web) whenever Working Draft differs from Saved Baseline.
- Styled with `--token-warning-muted` background, `1px` `rgba(245, 176, 65, 0.28)` border, `--token-warning` indicator dot + explicit label (`Unsaved draft changes` / `Несохраненные изменения`), ghost `Revert` button, and primary (`--token-primary` `#2F62E8`) `Save baseline` button.
- **Item-Level Draft Highlight**: Modified or newly created items (instruments, cash-flow rules, maturity rollovers) show a subtle warning border (`rgba(245, 176, 65, 0.28)`) + an `Edited` / `New` / `Draft` badge when Working Draft differs from Saved Baseline.

### Form & Sheet Patterns

- **Shared Sheet / Modal Container**: `--token-card` surface, `1px` `--token-border-subtle`, `rounded-[20px]`, rendered as a centered dialog on Desktop Web (`>= 1024px`), a bottom CSS sheet on Web (`< 1024px`), and a gesture-dismissible bottom sheet on Native, with `Escape`, backdrop, and Android hardware Back routed through `onRequestClose`.
- **Add / Edit Instrument**: Two-layer sheet optimized for `390px` ergonomics: always-visible **Primary fields** (kind, name, currency, balance, anchor date picker, annual rate, start/maturity dates) + collapsible **Payouts & Rules** section (payout schedule, accrual basis, interest routing, maturity action, capability switches) displaying a compact smart-defaults summary when collapsed.
- **Force Balance Override**: Explicit reconciliation delta (`Calculated balance on anchor date -> Actual balance -> Difference (+/-)`) alongside balance input and anchor date picker.
- **Add / Edit Cash Flow Rule**: Direction, cadence, amount, target replenishable instrument, and start/end dates.
- **Plan Rollover / Maturity Action**: `Rollover into planned successor` (rate, term, optional opening addition), `Transfer principal` to a replenishable account, or `Withdraw / leave idle`.

### Platform-Adaptive Interactive Primitives

Interactive overlays and controls in `src/ui/` adapt cleanly between Web and Native while keeping a single consumer import path (`@/ui/<name>`):

| Primitive           | Web (`>= 1024px` / `>= 768px`)                                                        | Web (`< 1024px` / `< 768px`)                                           | Native (`iOS` / `Android`)                                                                                                                             |
| :------------------ | :------------------------------------------------------------------------------------ | :--------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SheetModal`        | Centered dialog (`>= 1024px`, `lg:`)                                                  | Bottom CSS sheet (`< 1024px`, `max-h-[88dvh]`)                         | `BottomSheetSurface` (`layer="modal"`), `36x4px` drag handle, header-only `Gesture.Pan` (`idle \| dragging \| closing`) via `onRequestClose`, iOS KAV  |
| `Dialog`            | Centered dialog (`>= 768px`, `md:`)                                                   | Compact bottom CSS sheet (`< 768px`)                                   | `BottomSheetSurface` (`layer="modal"`), safe-area bottom padding                                                                                       |
| `AlertDialog`       | Centered dialog (`>= 768px`, `max-w-sm`, horizontal buttons, `z-[80]`)                | Compact bottom CSS sheet (`< 768px`, stacked `48px` buttons, `z-[80]`) | Compact confirmation bottom sheet over `@rn-primitives/alert-dialog` (`z-[80]`, stacked full-width `48px` buttons above Cancel, no drag handle)        |
| `CalendarDateField` | Anchored `@rn-primitives/popover` (`>= 768px`, `z-[70]`, `Today`, `Escape` / outside) | Bottom CSS sheet (`< 768px`, `max-h-[88dvh]`)                          | Nested `BottomSheetSurface` (`layer="popover"`, `z-[70]`), header with field `title` / `Today` / close, `Calendar` grid without `Gesture.Pan` wrapping |
| `Select`            | Anchored `@rn-primitives/select` (`z-[60]`, keyboard navigation, typeahead)           | Anchored `@rn-primitives/select` (`z-[60]`)                            | Scrollable bottom-sheet picker over `BottomSheetSurface` (`layer="select"`, `z-[60]`), header with `title` / close, `min-h-12` (`48px`) touch rows     |
| `FilterChips`       | Wrapped pill layout (`flex-wrap gap-2`, pointer/hover states)                         | Wrapped pill layout (`flex-wrap gap-2`)                                | Single-row horizontal `ScrollView` with momentum and `>= 44px` hit targets                                                                             |
| `KeyboardAccessory` | `null` (no-op)                                                                        | `null` (no-op)                                                         | iOS `InputAccessoryView` with localized `Done` (`Keyboard.dismiss()`) for numeric fields; `null` on Android (`softwareKeyboardLayoutMode: "resize"`)   |

- **Zero Layout Shift for Date & Select Pickers**: `CalendarDateField` and `Select` never expand inline inside modal forms; opening or dismissing them preserves form layout and `SheetModalBody` scroll position.
- **Nested Native Sheet Stacking (`BottomSheetSurface`)**: All Native overlays (`SheetModal`, `Select`, `CalendarDateField`, `AlertDialog`) mount through the shared root `<PortalHost />` rather than competing React Native `<Modal>` windows, using deterministic `Z_INDEX_CLASS` layers (`modal: z-50 < select: z-[60] < popover: z-[70] < alert: z-[80] < toast: z-[100]`). On iOS, portaled sheets render inside `FullWindowOverlay` wrapped in a local `<GestureHandlerRootView style={{ flex: 1 }}>` so gestures work inside the overlay window. Android hardware Back dismissals execute in strict LIFO order. On Web, nested `AlertDialog` confirmations over `SheetModal` keep `src/utils/modal-close-scheduler.web.ts` (1-frame `requestAnimationFrame`) so Radix releases `body` `pointer-events` and focus locks cleanly.
- **Breakpoint SSOT & CSS-First Rule**: `src/constants/breakpoints.ts` (`TABLET_BREAKPOINT = 768`, `DESKTOP_BREAKPOINT = 1024`) and `src/global.css` `@theme static` (`--breakpoint-md: 768px`, `--breakpoint-lg: 1024px`) are pinned in explicit `px` and guarded by `src/constants/breakpoints.test.ts`. Use pure Tailwind responsive classes (`md:` / `lg:`) whenever only geometry or animation changes (`SheetModal`, `Dialog`, `AlertDialog` on Web); reserve `useViewportLayout()` strictly for structural component-tree switches (`CalendarDateField` Web popover vs sheet, `ResponsiveTabsShell`, `Toaster`).
- **Platform File Convention (`*.tsx` / `*.web.tsx` / `*.shared.ts[x]`)**: Platform-split primitives in `src/ui/` live flat as `<name>.tsx` (Native default), `<name>.web.tsx` (Web, resolved by Metro/Expo), and `<name>.shared.ts` (shared types, constants, pure helpers, context) or `<name>.shared.tsx` (shared JSX subcomponents), keeping consumer imports at `@/ui/<name>` without barrel files.

### Empty, Error & Shortfall States

- **Empty State**: Centered `--token-card` container with `24px` muted icon inside a `48px` `--token-secondary` circle, calm title + one-sentence explanation, and clear recovery actions per screen:
  - `Overview`: first-run onboarding with `Add first instrument` + `Import JSON backup`.
  - `Portfolio`: separate empty states for instruments and cash-flow rules.
  - `Maturities`: dedicated empty state when no fixed-term deposits exist.
- **Urgent Action Banner**: Shown above the fold on `Overview` when `idleCapital > 0` or an unrolled deposit matures within `<= 30` days, linking directly to `Maturities`.
- **Error / Shortfall Banner**: `--token-negative-muted` (or `--token-warning-muted` for partial coverage) banner with `AlertCircle` icon, explicit numeric shortfall (e.g., `Uncovered monthly expense shortfall: -12,400 RUB`), and single recovery action.

### CLI-Generated RNR Primitives Policy

- Files generated by `@react-native-reusables/cli` (`src/ui/text.tsx`, `src/ui/button.tsx`, `src/ui/input.tsx`, `src/ui/popover.tsx`) remain untouched and automatically inherit updated `@theme static` semantic tokens. Hand-authored `src/ui/calendar.tsx` reads `tintColor` via `useCSSVariable("--color-foreground")`.

---

## 8. Data Visualization Specifications (`react-native-svg` + D3)

All charts render via `react-native-svg` + `d3-shape` / `d3-scale`, resolve colors via `useCSSVariable`, use `tabular-nums` for labels/ticks, and pair color with explicit labels/values.

### 1. Semicircle Expense Coverage Gauge

- **Purpose**: Shows how much of the user's manually entered monthly living expense target is covered by current monthly passive income.
- **Geometry**: `180deg` top semicircle arc with outer radial `2px` tick marks around the perimeter.
- **Colors**: Inactive track `--token-chart-muted` (`#252D42`); active progress arc uses linear/sweep gradient `--token-chart-gauge-start` (`#2E5EF2`) -> `--token-chart-gauge-end` (`#6895FF`) with a `5px` `#FFFFFF` / `--token-chart-nominal` indicator dot at the tip.
- **Labels**: Centered manual target caption (`Manual target · 55,000 RUB/mo`), large percentage (`28-32px` `Inter_700Bold`, `tabular-nums`), status badge (`Covered` / `Shortfall` in `--token-positive-muted` or `--token-warning-muted`), min/max range captions (`0 RUB` left, `55k RUB` right), and clean two-row summary (`Passive income (now)` and `Gap to manual target` / `Monthly surplus`) without redundant decorative strips.

### 2. Projection Area & Line Chart

- **Purpose**: Plots portfolio capital or monthly passive income across the selected horizon (`1Y`, `18M`, `3Y`, `5Y`) and displays the projected end-of-horizon capital (`Projected in 18M: 5,007,400 RUB (+11.3%)`).
- **Horizon Synchronization**: The horizon selector (`1Y` / `18M` / `3Y` / `5Y`) lives in `Projection` and synchronizes `Projection`, `Invested vs Earned` summary, `Monthly Income` bars (`Start / Peak / End`), and `Upcoming Maturities` preview, while Hero KPI and current `Expense Coverage` stay anchored to `calculationAnchorDate`.
- **Invested Capital vs Earned Interest**: Separates `Invested capital` (`Opening + Net contributions`) from `Earned interest` so user contributions are never conflated into a single "Net gain" figure.
- **`Accrued` vs `Paid` Monthly Toggle**: When switched to `Monthly` mode, an explicit `Accrued` / `Paid` toggle pill clarifies `at_maturity` and `first_day_of_month` payout timing.
- **Idle-Principal Transparency**: Fixed-term deposits without a configured rollover stop accruing (`0%`) at maturity rather than auto-renewing. When deposits mature to idle before the selected horizon ends, the card displays a clear warning note (`--token-warning`) stating how much capital sits idle and which perpetual instruments continue compounding.
- **Geometry**: Smooth `d3.curveMonotoneX` path (`2px` stroke in `--token-chart-nominal` `#5B8BFF`) with vertical linear-gradient area fill (`rgba(91, 139, 255, 0.24)` -> `0`). Subtle dashed `--token-chart-grid` horizontal gridlines and right-aligned Y-axis labels.
- **Composable Mode Overlays**:
  - `After-Tax`: `--token-chart-after-tax` (`#34D399`, `1.75px` solid or dashed)
  - `Inflation-Adjusted`: `--token-chart-inflation` (`#A78BFA`, `1.75px` dashed)
  - `Monthly Expenses Target`: `--token-chart-expenses` (`#F5B041`, `1.5px` dashed reference line)
- **Interactivity & Event Strip**: Vertical hairline scrubber (`1px` `rgba(255, 255, 255, 0.28)`) with dot marker and floating frosted-glass tooltip (`--token-glass-tooltip`) showing exact date, nominal value, and active mode deltas. Optional bottom strip of `2px`-wide micro-bars marking monthly payout/maturity events.

### 3. Comparative Monthly Income Bars

- **Purpose**: Compares baseline vs modified monthly passive income across the selected forecast horizon (e.g., Start vs Peak monthly within horizon vs Horizon End).
- **Geometry**: Rounded-top vertical bars (`rx=8`) rendered via `react-native-svg` (`<Svg>` + `<LinearGradient>` + `<Rect>`) with direct numeric values and signed `%` deltas rendered above each bar (`tabular-nums`).
- **Colors**: Highlighted/primary bar uses vertical gradient `--token-chart-bar-primary-start` (`#4D7CF7`) -> `--token-chart-bar-primary-end` (`#1E3A8A`); comparison bars use `--token-chart-bar-muted-start` (`#252D42`) -> `--token-chart-bar-muted-end` (`#171C2B`).
- **Footer**: 2-column recessed KPI wells (`--token-surface-inset` `#0D1018`, `rounded-[14px]`) summarizing horizon-scoped figures underneath (`Peak monthly (18M)` with peak month label and `Earned interest (18M)` alongside `Invested capital`).

### 4. Instrument Micro-Sparklines, Allocation Bars & Health Strips

- **Micro-Sparkline**: `44x18px` inline `<Svg>` path inside instrument rows (`1.5px` stroke in `--token-positive` `#34D399` for compounding/growing accounts, `--token-chart-nominal` `#5B8BFF` for steady fixed deposits, `--token-negative` `#F06464` for step-down rollovers).
- **Horizontal Allocation Bar**: `4px`-tall `rounded-full` bar (`--token-primary` `#2F62E8` fill over `--token-secondary` `#1C2233` track) showing portfolio share %.
- **Segmented Health / Coverage Strip**: Row of `2x10px` vertical ticks (`--token-primary` / `--token-positive` for filled segments, `--token-chart-muted` for remaining) for quick visual density in summary cards.

---

## 9. Navigation Architecture & Responsive Layout

Mitavel uses **4 primary destinations**: `Overview`, `Portfolio`, `Maturities`, and `Settings`.

### Mobile (`< 1024px`)

- Single-column scrollable layout (`16px` horizontal padding, `100px` bottom safe padding so content clears the floating bar).
- Tablet (`>= 768px` and `< 1024px`) arranges compact summary KPI tiles in 2 columns while keeping single-column major cards.
- **Floating Glass Bottom Navigation**: `60px`-tall `rounded-full` pill centered near the bottom edge (`16px` horizontal inset + bottom safe-area offset), styled with `--token-glass-surface` / `--token-glass-surface-native` and `1px` `--token-glass-border`. Displays 4 equal-width icon+label tabs (`20px` icon, `11px` label; active tab highlighted with `--token-foreground` and subtle pill fill `--token-glass-control`).

### Desktop Web (`>= 1024px`)

- **Fixed Left Sidebar (`228px`)**: `--token-sidebar` (`#0A0D16`) with `1px` right border `--token-border` (`#22293C`). Top brand mark (`Mitavel`), 4 navigation items (`44px` height, `rounded-xl`, active uses `--token-secondary` + `--token-foreground` + cobalt left accent indicator), and bottom portfolio summary / display currency badge.
- **Screen Titles & No Eyebrows**: Screen titles stand on their own without uppercase eyebrow/kicker labels above them; forecast date ranges sit cleanly below or beside the title as muted metadata.
- **Workspace Bento Grid**: Centered `max-w-[1200px]` workspace with 2-column bento grid (`7 cols` left for Hero KPI, Composable Mode Toggles tightly grouped below Hero, Projection Chart, and Instruments; `5 cols` right for Expense Coverage Gauge, Comparative Income Bars, and Upcoming Maturities).

### Screen Mockups & Per-Screen Architecture (`design/mockups/`)

- **Shared Zero-Server Mockup Shell (`design/mockups/shared/`)**: Full-viewport static HTML/JS mockups (`theme.js`, `icons.js`, `format.js`, `scenario-horizons.js`, `scenario.js`, `kit.js`) consuming `design/tokens.css`, native responsive breakpoints (`< 1024px` floating bottom nav vs `>= 1024px` fixed `228px` sidebar), real cross-screen links, and a compact floating corner overlay pill for `Working Draft` and `Empty State` toggles (no artificial device frame or top preview header).
- **`design/mockups/overview/index.html`**: Hero KPI + adaptive effective yield, urgent idle/maturity banner, 3-state inflation + after-tax modifiers, projection chart with invested-vs-earned and `Accrued`/`Paid` toggle, expense coverage, clickable upcoming maturities deep-linking to `../maturities/index.html?focus=<id>`, instruments summary, and onboarding empty state.
- **`design/mockups/portfolio/index.html`**: Summary header strip, horizontally scrollable type filters (`All` / `Deposits` / `Savings` / `Planned`), search, instrument cards with capability/routing/draft badges, cash-flow rules list, and Add/Edit Instrument, Force Balance Override, and Add/Edit Cash Flow sheets.
- **`design/mockups/maturities/index.html`**: Maturity risk summary, interactive before/after rollover delta comparison, chronological maturity timeline with `?focus=<id>` deep-link highlight and income drop-offs, item-level `Draft` badges, and Plan Rollover / Maturity Action sheet.
- **`design/mockups/settings/index.html`**: General (language, display currency, manual FX rate), Calculation Modes (tax presets/brackets/timing, editable official and personal inflation rates, monthly expenses target/indexing/drawdown), and Data & Backup (JSON export/import preview, destructive reset).

---

## 10. Accessibility & QA Checklist

- **Contrast**: Interactive text and buttons meet WCAG AA (`>= 4.5:1` normal text, `>= 3:1` large text/graphics). Never place `--token-subtle-foreground` (`#636E88`) on primary action labels.
- **Touch Targets**: Every tappable button, quick-action, chip, and tab has at least `44x44px` hit area.
- **Focus Visibility (Web)**: Interactive controls expose `--token-ring` (`#5B8BFF`) on `:focus-visible`.
- **Motion Sensitivity**: Respect `ReduceMotion.System` in Reanimated and `prefers-reduced-motion` on Web.
- **Data Anonymization**: All docs, mockups, and test fixtures must strictly use synthetic anonymized entities (`Bank A` - `Bank F`, synthetic balances) and never real personal bank names or real portfolio amounts.
