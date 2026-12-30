# Mitavel Design System

This guide describes the four interactive HTML references in [mockups](./mockups/) and how to translate their design to Expo on iOS, Android and Web. The mockups use synthetic data for Bank A through Bank F. The application and the HTML references share [tokens.css](./tokens.css). Screen implementation and feature availability in Expo follow the roadmap and OpenSpec.

## 1. Visual direction

The current balance and the projection occupy one continuous surface. A near-black canvas warms to burnt orange behind the plot. A thin, light line separates the nominal value from the darker copper area below it. On a phone the curve reaches both screen edges. On desktop it fills the forecast column beside a quieter panel of controls.

- Keep screen titles compact. Place forecast dates and instrument counts next to their context.
- Separate recurring ledger entries with hairlines. Reserve a filled surface for a group the user operates on, such as a rollover comparison, cash flow rules or an editor.
- Use ivory for the selected range and chart readout, deep orange for the primary action and a warm tint for the active destination. Keep the nominal curve the same color in both directions. Use status colors for risk, unsaved changes and destructive decisions.
- Keep the interface dark across all three platforms. Respect safe areas, font scaling and reduced motion.

## 2. Color and surface roles

`design/tokens.css` is the only palette. It exposes plain `:root` variables without imports or theme directives. `src/global.css` maps the same names to Uniwind's `@theme static`. Read colors for Expo navigation, icons, calendar and SVG props with `useCSSVariable`. Do not copy the palette into TypeScript. The splash background in `app.json` is a static native resource outside the lifetime of these tokens.

| Token suffix after `--token-`                                                             | Application                                                                                           |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `background`, `sidebar`                                                                   | Full-width canvas and fallback rail surface. The mockup rail is transparent over the shared backdrop. |
| `card`, `card-foreground`                                                                 | Grouped actions, comparison details, chart readouts, preset lists                                     |
| `surface-inset`                                                                           | Recessed tracks and supporting surfaces such as the calendar grid                                     |
| `popover`, `popover-foreground`                                                           | Modal and sheet surfaces above the workspace                                                          |
| `secondary`, `secondary-foreground`, `muted`, `accent`, `accent-foreground`               | Quiet buttons, inactive switches and hover feedback                                                   |
| `foreground`, `foreground-secondary`                                                      | Main financial values, headings, supporting values                                                    |
| `muted-foreground`, `subtle-foreground`                                                   | Labels, dates and axis ticks                                                                          |
| `border`, `border-subtle`, `input`                                                        | Group dividers, ledger rules and stronger field boundaries                                            |
| `primary`, `primary-foreground`                                                           | Burnt orange action with dark text and icons                                                          |
| `chip-active`, `chip-active-foreground`                                                   | Selected range or type, with dark text on ivory                                                       |
| `ring`                                                                                    | Keyboard focus, highlighted links and month headings on the dark timeline                             |
| `chart-after-tax`, `chart-inflation`, `chart-expenses`                                    | Blue After-Tax, lilac real yield and yellow expense target across plots and controls                  |
| `positive`, `positive-muted`                                                              | Green gains and preserved income                                                                      |
| `negative`, `negative-muted`                                                              | Cool rose for a loss, validation error or unplanned drop in income                                    |
| `warning`, `warning-muted`                                                                | Lemon yellow on dark olive for a partial shortfall, pending decision or unsaved change                |
| `destructive`, `destructive-foreground`                                                   | Carmine with white text for confirming a reset or replacement of saved data                           |
| `glass-surface`, `glass-surface-native`, `glass-tooltip`, `glass-border`, `glass-control` | Navigation over moving content, preview and notifications                                             |
| `hero-decimal`, `hero-action`, `hero-action-border`                                       | Secondary digits, selected navigation tint and emphasis                                               |
| `glow-*`, `hero-start`, `hero-mid`, `hero-end`, `hero-border`                             | Reflected light in the header, summary surfaces and the projection backdrop                           |
| `scrollbar-thumb`, `scrollbar-thumb-hover`                                                | Scrollable surfaces                                                                                   |

The foreground on the canvas is 18.70∶1, the muted label on the card is 8.91∶1 and primary button text on its base color is 7.06∶1. Month headings use `ring` on `background` at 9.63∶1. The destructive pair is 6.13∶1. The warning pair is 11.80∶1. Check text against the local background at the brightest part of each gradient. Maintain 4.5∶1 for normal text and 3∶1 for large text and meaningful visual boundaries. Always add a sign, icon or descriptive text to a status.

## 3. Balance and controls

- Anchor the current total, current monthly income and effective yield to `calculationAnchorDate`. The projection horizon controls future data only.
- Set the decimal fraction at 72% of the integer size. Use a smaller currency label on the same baseline. Let large amounts claim the full width before wrapping the unit.
- Show the active tax and inflation modes with the signed result. Desktop shows the nominal, after-tax and real yield chain as applicable. Phones show the active result and its nominal reference. The yield detail sheet exposes the Fisher calculation and weighted rates per currency.
- Keep Add Deposit, Cash Flow, Override and Rollover together. Use a vertical action list in the desktop side column and an icon-and-label row below the chart readout on compact screens.
- Place the After-Tax switch and Off / Official / Personal inflation selector beside the plot on desktop and below the projection summary on phones. Include the current rates and the signed effect of each modifier. The Monthly target toggle remains inside the monthly projection.
- Match each modifier’s icon, active control, legend and rate to its series token, including Settings and the yield sheet. The active point and mobile rate follow real yield when inflation is on, then After-Tax, then nominal. Keep signs on rates. Use financial status colors for separate gains, losses and shortfalls.
- Place urgent rollover or idle-capital notices under quick actions on phones and below the calculation modes on desktop. Keep the deposit count and Plan link in the heading row. Show maturing principal and maximum monthly loss as separate labeled values. Keep signs, values and units together and wrap between groups. The entire notice links to Maturities.

## 4. Typography, Tabular Numerals & Numeric Formatting

### Font Family & Android Weight Tokens

Use **Space Grotesk Bold (700)** for balances, prominent rates, chart readouts, ledger amounts and numeric inputs. Use **Inter** for headings, actions, dates, scales and supporting copy. The HTML references load both families from Google Fonts. The `.figure` class pairs Space Grotesk with an Inter fallback.

Expo bundles Inter through `@expo-google-fonts/inter` and Space Grotesk Bold through `@expo-google-fonts/space-grotesk`, declared in a single registry (`src/constants/fonts.ts`) and loaded in `src/hooks/use-app-fonts.ts`. Use explicit face names on Android. The font mappings in `src/global.css` are:

| CSS Token              | Font Face              | Weight | Usage                                                            |
| :--------------------- | :--------------------- | :----- | :--------------------------------------------------------------- |
| `--font-sans`          | `Inter_400Regular`     | `400`  | Body copy, descriptions, secondary metadata                      |
| `--font-sans-medium`   | `Inter_500Medium`      | `500`  | Labels, pill text, nav items, delta lines                        |
| `--font-sans-semibold` | `Inter_600SemiBold`    | `600`  | Section titles, card headers and buttons                         |
| `--font-sans-bold`     | `Inter_700Bold`        | `700`  | Strong text and numeric fallback                                 |
| `--font-figure`        | `SpaceGrotesk_700Bold` | `700`  | Balances, prominent rates, readouts, ledger figures, num. inputs |

`src/global.css` keeps single font face names inside `@theme static` for Native (`iOS`/`Android`) and appends a web-only `:root { @variant web { ... } }` fallback stack (`ui-sans-serif, system-ui, sans-serif` for Inter tokens, and `"Inter_700Bold", ui-sans-serif, system-ui, sans-serif` for `--font-figure`) for browsers.

### Type scale

| Role                                 | Size  | Weight  | Tracking |
| ------------------------------------ | ----- | ------- | -------- |
| Current portfolio                    | 32–76 | 700     | -0.035em |
| Portfolio and maturity summaries     | 32–52 | 700     | -0.035em |
| Screen title                         | 24    | 600     | -0.04em  |
| Sheet title                          | 21    | 600     | -0.03em  |
| Section title                        | 19    | 600     | -0.03em  |
| Timeline month                       | 15    | 600     | -0.025em |
| Desktop Add Deposit                  | 15    | 700     | normal   |
| Ledger title                         | 14–16 | 600     | normal   |
| Ledger balance                       | 15–18 | 700     | -0.015em |
| Body text and controls               | 13–16 | 400–600 | normal   |
| Dates, metadata and compact controls | 12–13 | 400–600 | normal   |
| Axis ticks and compact navigation    | 11–12 | 500     | normal   |

Use platform-independent layout units in React Native. Body text needs approximately 1.45 line height. Keep headings closer to 1.25. Form controls (`Input`, `Textarea`, `Select`, `CalendarDateField`) use 14px (`text-sm`) across platforms and viewports to match buttons and surrounding UI controls.

### Tabular Numerals (`tabular-nums`)

Every financial amount, interest rate, percentage, delta, date, and chart axis tick **must** apply `tabular-nums` (`fontVariant: ["tabular-nums"]` in React Native / `font-variant-numeric: tabular-nums` on Web) so columns align vertically and figures never jitter during live recalculation or scrubbing.

### Localization (`en` / `ru`) & Currency (`RUB` / `USD`) Formatting

Examples use the anonymized canonical scenario from `docs/PRODUCT.md` (`Bank A` - `Bank F`, `1 USD = 90 RUB`):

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

## 5. Spacing and shape

Use a four-unit spacing scale. Keep related metrics within 4–12 units. Leave 24–40 units between major sections. Standard mobile gutters are 16, increasing to 28 on wider tablets and 32–40 on desktop. Align amounts on the right and group their subordinate FX values underneath.

On desktop with a fine pointer, use a minimum height of 40 for form fields and sheet actions, 36 for general actions and 32 for compact controls. Below 1024 or with a coarse pointer, all minimums rise to 44. Let controls grow with text. Keep short dates together and let longer labels wrap before their associated figures.

Use the 8-unit inset radius for small options, 12 for fields, 16 for panels and 24 for the desktop controls panel. Separate ledger entries with hairlines. Buttons, chips, switches, input fields, routine panels and dialogs use solid fills without bevels or drop shadows. Keep hover, pressed and focus feedback. A thin outline separates the floating dock from scrolling content.

Align text and controls in the forecast and financial summaries with the header and ledger. Follow the [portfolio projection](#portfolio-projection) rules for the width of the plot and its backdrop. Blend the light into the page above and below each section, and fade its sides on desktop. Use a copper glow behind the portfolio allocation. The maturity summary uses a rose tint while any deposit needs a plan and a green tint when all have plans.

Paint one page background behind the entire shell, including the transparent navigation rail and the margins beyond the content width. The HTML reference places the radial gradient on the document root. Its center is at 35% of the width and 60 units above the top. Horizontal and vertical radii are 80% of the width and 340 units. The stops are `glow-mid`, `glow-outer` at 54% and `background`.

For the Expo shell, adapt [AmbientGlow](../src/features/app-shell/components/ambient-glow.tsx) at the common ancestor of the rail and content. Use a full-width, 340-unit-tall SVG with `viewBox="0 0 425 340"`, `preserveAspectRatio="none"` and a user-space radial gradient centered at (148.75, −60) with radius 340. Keep decorative layers outside the accessibility tree and pointer handling.

## 6. Iconography (`lucide-react-native`)

All outline icons use `lucide-react-native` backed by `react-native-svg`:

- **Stroke Width**: `1.75` default across cards, rows, inputs, and buttons; `1.5` for large (`>= 24px`) and navigation tab icons.
- **Sizes**:
  - `16px`: inline metadata badges, trend arrows, draft bar dot/icon, calendar chevrons.
  - `16–18px`: inline actions, form inputs and quick actions.
  - `20px`: navigation tabs and sidebar items.
  - `24px`: empty-state emblems and modal headers.
- **Color Binding**: Use Tailwind `accent-*` / `text-*` where supported, or pass `useCSSVariable("--color-foreground")` / `useCSSVariable("--color-muted-foreground")` directly to the `color` prop.
- **Canonical Domain Mapping**:
  - Navigation: `LayoutGrid` (Overview), `Landmark` / `Wallet` (Portfolio), `CalendarClock` (Maturities), `SlidersHorizontal` (Settings).
  - Hero Quick Actions: `Plus` (Add Deposit), `ArrowLeftRight` (Cash Flow), `Sliders` (Override), `RefreshCw` (Rollover).
  - Modes & Draft: `Percent` (Tax), `TrendingDown` (Inflation), `Receipt` (Monthly Expenses), `AlertTriangle` / `RotateCcw` / `Save` (Working Draft).

---

## 7. Component & State Patterns

### Ledgers and selection

- Order visible instruments in a single flat ledger (Active, then Planned, then Matured) without group headings, using status badges on Planned and Matured rows. Keep identity, rate, dates, balance, monthly income, interest route, payout schedule, accrual basis, maturity action, anchor and capabilities together. Show `Withdraw at maturity` as a compact badge in the title row and keep `Transfer` or `Roll over` details on a dedicated line below. For planned rollovers, lay out opening addition and rollover principal side by side horizontally. Offer Edit on every row and Override only for active instruments. Search by name or currency code. Keep the summary and rules independent of the filters.
- Give cash flow rules separate Schedule and Account lines. Include dates and the applicable day. Replace a missing or incompatible account with a warning and keep Edit available.
- With no instruments, show the zero summary above Add first instrument. Keep remaining rules and any draft actions accessible.
- Display maturity events by month with a date marker, plan status, principal, time remaining, annual and monthly impact, comparison and planning actions. A deep link visibly identifies the focused row and selects the corresponding comparison.
- Allow filter options to wrap on web. Use a horizontal native `ScrollView` for longer sets. Selection is explicit through the active fill and accessibility state. Maintain 44-unit touch targets on controls.
- Show the working draft bar below the header. Use a yellow warning icon and title on a dark olive surface, a neutral Revert button and an ivory Save baseline button. Keep Edited, New and Draft indicators on individual entries. Use warning tints independently of gain or loss.
- Use a skeleton only while resources or data are actually loading. Keep values present during a recalculation when possible. Use short feedback for state changes and sheet entry. Take the reduced-motion path immediately when requested.

### Form & Sheet Patterns

- Text, number and date fields, selects, text areas, segmented controls, switch rows, disclosures and neutral form buttons share a 1-unit `input` border and 12-unit corners. Blend 55% `secondary` with 45% `popover` in sRGB for the field surface. Keep solid primary and destructive fills for confirmation.
- Use 13-unit medium labels with 6 units of space above the control. Align field edges in each row. Inset values and trailing icons by 12 units. Give a segmented control one outer border and inset the selected fill within the full-height hit target. Let multiline controls grow vertically.
- Hover brightens the border. Use `ring` for focus and open disclosures. An invalid field keeps the `negative` border and focus outline alongside its message. Preserve the active series or cash-flow direction color inside the control.
- In the HTML mockups, [theme.js](./mockups/shared/theme.js) applies field styles to native inputs, `.field-control` and `.field-segments`. Use [kit.js](./mockups/shared/kit.js) for `fieldButton`, `segment`, `renderSelect` and `renderSwitchTrack`. Align expanded Payouts & Rules fields with the primary fields and expose each capability as a switch.
- **Shared Sheet / Modal Container**: `--token-popover` surface, `1px` `--token-glass-border`, rounded top corners, rendered as a centered dialog on Desktop Web (`>= 1024px`), a bottom CSS sheet on Web (`< 1024px`), and a gesture-dismissible bottom sheet on Native, with `Escape`, backdrop, and Android hardware Back routed through `onRequestClose`.
- Use a 75% black backdrop. Keep the header and actions fixed while the body scrolls. Associate the subtitle with the dialog description. Compact action rows reserve three fifths of the available button space for confirmation.
- Align yields, currency balances and reconciliation values in rows with tabular figures and subtle dividers. Mark the selected maturity action with a check, a warm outline and a pressed state.
- **Add / Edit Instrument** shows Deposit or Savings, optional name, currency, balance, annual rate, start, applicable maturity and balance anchor. Derive Planned from a future start and explain the locked anchor. In the collapsible Payouts & Rules section, separate accrual from payout, show the interest route and applicable recipient, and keep both capability switches. Give deposits a separate At maturity section for the principal action, recipient and optional rollover amount.
- **Force Balance Override** starts with a blank actual amount and the calculation date. Put any incomplete-data warning above Calculated, Actual and Difference. Omit the difference before the known balance date.
- **Add / Edit Cash Flow Rule** shows direction and optional name, then an eligible account with name, currency and rate above the amount. Use the account currency. Follow with One-off or Recurring, the applicable frequency, dates and optional day of month. Contributions need replenishment and withdrawals need partial withdrawal.
- In edit mode, put Delete at the end of the scrolling body. Keep Cancel and Apply in the fixed footer. Confirm deletion and explain which references will remain.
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
- **Nested Native Sheet Stacking (`BottomSheetSurface`)**: All Native overlays (`SheetModal`, `Select`, `CalendarDateField`, `AlertDialog`) mount through the shared root `<PortalHost />` rather than competing React Native `<Modal>` windows, using deterministic `Z_INDEX` layers (`modal: z-50 < select: z-[60] < popover: z-[70] < alert: z-[80] < toast: z-[100]`). On iOS, portaled sheets render inside `FullWindowOverlay` wrapped in a local `<GestureHandlerRootView style={{ flex: 1 }}>` so gestures work inside the overlay window. Android hardware Back dismissals execute in strict LIFO order. On Web, nested `AlertDialog` confirmations over `SheetModal` keep `src/utils/modal-close-scheduler.web.ts` (1-frame `requestAnimationFrame`) so Radix releases `body` `pointer-events` and focus locks cleanly.
- **Breakpoint SSOT & CSS-First Rule**: `src/constants/breakpoints.ts` (`TABLET_BREAKPOINT = 768`, `DESKTOP_BREAKPOINT = 1024`) and `src/global.css` `@theme static` (`--breakpoint-md: 768px`, `--breakpoint-lg: 1024px`) are pinned in explicit `px` and guarded by `src/constants/breakpoints.test.ts`. Use pure Tailwind responsive classes (`md:` / `lg:`) whenever only geometry or animation changes (`SheetModal`, `Dialog`, `AlertDialog` on Web); reserve `useViewportLayout()` strictly for structural component-tree switches (`CalendarDateField` Web popover vs sheet, `ResponsiveTabsShell`, `Toaster`).
- **Platform File Convention (`*.tsx` / `*.web.tsx` / `*.shared.ts[x]`)**: Platform-split primitives in `src/ui/` live flat as `<name>.tsx` (Native default), `<name>.web.tsx` (Web, resolved by Metro/Expo), and `<name>.shared.ts` (shared types, constants, pure helpers, context) or `<name>.shared.tsx` (shared JSX subcomponents), keeping consumer imports at `@/ui/<name>` without barrel files.

### Empty, Error & Shortfall States

- **Empty State**: Centered `--token-card` container with `24px` muted icon inside a `48px` `--token-secondary` circle, calm title + one-sentence explanation, and clear recovery actions per screen:
  - `Overview`: first-run onboarding with `Add first instrument` + `Import JSON backup`.
  - `Portfolio`: separate empty states for instruments and cash-flow rules.
  - `Maturities`: dedicated empty state when no fixed-term deposits exist.
- **Urgent Action Banner**: Surface idle capital and unplanned deposits maturing within 30 days near the forecast controls, linking to Maturities. Prioritize idle capital when present.
- **Error / Shortfall Banner**: `--token-negative-muted` (or `--token-warning-muted` for partial coverage) banner with `AlertCircle` icon, explicit numeric shortfall (e.g., `Uncovered monthly expense shortfall: -12,400 RUB`), and single recovery action.

### CLI-Generated RNR Primitives Policy

- Files generated by `@react-native-reusables/cli` (`src/ui/text.tsx`, `src/ui/button.tsx`, `src/ui/popover.tsx`) remain untouched and automatically inherit updated `@theme static` semantic tokens (`src/ui/input.tsx` is customized to `text-sm` to match other form controls). Hand-authored `src/ui/calendar.tsx` reads `tintColor` via `useCSSVariable("--color-foreground")`.

---

## 8. Data visualization

Use vector geometry, tabular labels and accessible descriptions. Expo uses `react-native-svg` with D3 scales and paths. HTML references use inline SVG with matching semantic colors.

### SVG parity across Expo Web, iOS and Android

Use one `react-native-svg` component for all three platforms. Match the inline SVG in [Overview](./mockups/overview/index.html) and [Portfolio](./mockups/portfolio/index.html). The existing SVG dependency supports these layers.

- Keep the forecast backdrop separate from the data paths. Stretch its `640 × 1000` viewBox to the measured balance and plot region with `preserveAspectRatio="none"`. Paint the vertical base, the user-space radial light at (467, 800) with radius 670, then the lower fade. Keep the focal point at the center for Android compatibility.
- Use `Defs`, `LinearGradient`, `RadialGradient` and `Stop`. Give each chart instance unique gradient IDs. Resolve token colors with `useThemeColor` and pass opacity separately via `stopOpacity`. Use percentage strings for offsets. The native parser in version 15.16.0 drops the fractional position of a string such as `.35`, so use `35%`.
- Apply the copper fill to the closed area path and the light gradient to the open stroke. Keep the same viewBox, ratios, dash lengths and `vectorEffect="non-scaling-stroke"` on the projection curves. Compute the currency segment length from its share of `2 × π × radius` and use the circumference as the gap.
- For visual acceptance compare matching scenarios and logical viewport sizes on Web, iOS and Android. Check the first and last points, chart and backdrop alignment, monthly and adjusted states, and the currency split. Gradient parameter checks do not cover GPU rendering, text rasterization or edge antialiasing.

### Portfolio projection

- Build the curve through the supplied scenario points. Keep it within adjacent values to avoid overshoot. Draw a 2.25-unit non-scaling stroke from `ring` to `foreground` over a vertical gradient from copper at 70% stop opacity to transparent. Set the area path opacity to 42% for monthly or adjusted views. Keep the grid and expense target above the fill.
- Below 640 units of viewport width, extend only the forecast backdrop, curves, fill, grid and expense target to the screen edges. From 640 up, clip all forecast graphics to the content column. On desktop that column ends before the gap to the controls panel.
- From 1024 units of viewport width, fade the backdrop and area fill over the outer 12% of each side of the visible plot. Measure the fill mask against the SVG viewBox to exclude the extended path bounds. Fade the plot layer from transparent at each column edge to 60% opacity at 12 units and full opacity at 36 units. Keep event bars, labels, the selection guide, marker and readout at full opacity.
- Keep both axes' labels, event bars, selection guide, marker and halo, readout and controls inside the column at every width. Align the first and last dates with the column edges and center intermediate dates on their points. Below 540 units of content width, label every other date. Below 320, label every other grid line as well.
- In Expo, measure the column with `onLayout`. Map the selected horizon to `[10, columnWidth - 10]` with one D3 x-scale, leaving room for the marker halo. Use this scale for paths, event bars, dates and selection. Clamp gestures to the real endpoints before inverting the scale. In the wider SVG, offset the plot by the mobile gutter and extend each path horizontally at its endpoint values to the drawing bounds. These extensions are decorative. Never add periods, ticks, selectable points or values to the forecast.
- Place scale labels inside the plot on the left for capital and on the right for monthly income. When the selected endpoint is on the scale side, move the labels inward to clear the guide and marker halo by 4 units. Use `foreground` over `glow-mid` at 70% opacity behind each label so curves and the dashed target can cross the scale without obscuring digits. Keep the label dimensions independent of the stretched SVG viewBox.
- Label invested capital separately from earned interest. Show monthly Accrued and Paid as distinct metrics. Use a dashed line for the comparison, `chart-after-tax` for tax-adjusted values, `chart-inflation` for real values and a dashed `chart-expenses` reference for the monthly target.
- Keep every point reachable even when alternating date labels are omitted on narrow plots. Reserve space above the series for an ivory readout of the date and amount. Connect it to the selected point with a vertical guide. Show the event, comparison and any adjustment below the range controls. Support touch, mouse and keyboard arrows. Announce both date and amount through the slider value. Use a labeled adjustable control in Expo.
- The 1Y, 18M, 3Y and 5Y horizons update the projected end date, invested principal, earned interest, income milestones and upcoming maturities together. Show idle principal and its effect on yield when relevant.

### Coverage and monthly income

- Draw the expense gauge as a graduated semicircle with a tip marker. Pair the manual target with the percentage, Covered or Shortfall status, income, signed gap or surplus, and Edit link.
- Compare Now, Peak and End on a common zero baseline. Use `chart-bar-primary-*` for the baseline, `chart-bar-muted-*` for the comparison and `negative` for a sharp drop. Print amounts, dates and signed differences directly. Include average and peak amounts beneath the chart.
- Base the currency ring on active balances converted at manual FX. In each legend row, pair the currency code and indented subordinate native amount on the left with the bold share vertically centered on the right. Omit the ring and deployment percentage at zero capital. HTML mockups show the target per-instrument trend sparkline with hover/focus details (period, start-to-end range and signed delta) on Portfolio and Overview rows; render sparklines in the app only once a real per-instrument trend series is supplied.

## 9. Responsive structure

- Below 1024, float the four icon-and-label destinations in a dark dock above the safe area. Reserve the bottom inset when scrolling and keep focused controls above the dock. Extend the portfolio and maturity summary backdrops across the viewport while keeping text and controls within the page gutters.
- From 1024 on desktop web, use a 96-unit navigation rail with stacked icons and names. Anchor the forecast start, display currency and manual FX in the header. Limit the workspace to 1440 units. Give controls and comparison views a separate column while keeping the chart or ledger dominant.
- The web reference uses responsive grids, regular flow and SVG. In Expo, use wrapping flex rows and measured widths for columns, safe-area insets for fixed navigation and `Pressable` for native feedback. Use `SheetModal` for dialogs and Gesture Handler with Reanimated for chart scrubbing. Expose increment and decrement accessibility actions alongside gestures. Match the structure at the same available width. Keep touch and keyboard behavior independent of hover.

### Screen Mockups & Per-Screen Architecture (`design/mockups/`)

Open each HTML file directly. Tailwind v4 loads through the browser CDN, and Google Fonts supplies Inter and Space Grotesk Bold. Internet access is required for the styled preview. No build step or local server is needed. `shared/theme.js` supplies the token bindings and global browser styles, while `shared/kit.js` owns navigation, headers, preview controls, sheets and focus management. Screens compose Tailwind classes alongside the existing scenario and formatter modules.

| Reference                                     | Structure                                                                                                                                          |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Overview](./mockups/overview/index.html)     | Responsive balance and projection, controls, coverage, monthly income, maturity links with `?focus=<id>`, instrument list and first-run onboarding |
| [Portfolio](./mockups/portfolio/index.html)   | Currency split, searchable and filterable ledger, cash flow rules, add/edit sheets and balance reconciliation                                      |
| [Maturities](./mockups/maturities/index.html) | Income at risk, chronological timeline, comparison and maturity action editor                                                                      |
| [Settings](./mockups/settings/index.html)     | General, Tax Engine, Inflation Rates, Monthly Expenses and Data & Backup in one continuous form with section descriptions                          |

Preview is a mockup-only floating overlay for draft and empty states. Its launcher sits beside the phone dock in a separate space and at the bottom of the desktop rail. Opening it never changes the layout or the navigation item count. Mockup operations use in-memory state, sample JSON and simulated outcomes. Native behavior and persistence follow the application specifications.

## 10. Accessibility & QA Checklist

- **Contrast**: Interactive text and buttons meet WCAG AA (`>= 4.5:1` normal text, `>= 3:1` large text/graphics). Never place `--token-subtle-foreground` on primary action labels.
- **Touch Targets**: Give each touch control a hit area of at least 44 by 44 logical units. Use `hitSlop` for smaller icons on native when the parent has enough room and adjacent targets stay separate.
- **Focus Visibility (Web)**: Interactive controls expose `--token-ring` on `:focus-visible`.
- **Motion Sensitivity**: Respect `ReduceMotion.System` in Reanimated and `prefers-reduced-motion` on Web.
- **Data Anonymization**: All docs, mockups, and test fixtures must strictly use synthetic anonymized entities (`Bank A` - `Bank F`, synthetic balances) and never real personal bank names or real portfolio amounts.
