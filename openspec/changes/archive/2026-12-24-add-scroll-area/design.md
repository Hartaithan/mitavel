# Design

## Context

See `proposal.md` for motivation and scope boundaries.

Mitavel's UI primitive layer (`src/ui/`) already follows a platform-split convention (`*.shared.ts`, `*.tsx` for Native, `*.web.tsx` for Web) used by `dialog`, `sheet-modal`, `select`, `filter-chips`, and `toast`. On Web, `@rn-primitives/*` already runs Radix UI primitives under the hood, styled with dark-only Uniwind / Tailwind CSS v4 tokens from `design/tokens.css` (mapped in `@theme static` in `src/global.css` and enforced by `tests/theme-tokens.test.ts` with zero hardcoded colors in `src/global.css`).

No dedicated mockup file under `design/mockups/` is required because this change introduces a foundational scrollbar primitive and dark-only scrollbar tokens aligned with `design/DESIGN.md` rather than a new screen layout.

## Goals / Non-Goals

**Goals:**

- Provide a single cross-platform `ScrollArea` import (`@/ui/scroll-area`) with clean TypeScript parity between Native and Web (since `tsc` resolves imports against `scroll-area.tsx`).
- Deliver shadcn/Radix-style overlay scrollbars on Web for bounded containers (`SheetModalBody` and future modals/panels) while keeping native `ScrollView` with zero extra runtime dependencies on iOS/Android.
- Ensure visual consistency between `ScrollArea` and native-scrolled web elements (`Select`, `Popover`, `CalendarDateField`, `Textarea`, future `FlatList`) through shared dark-only tokens in `design/tokens.css`.
- Avoid Radix `ScrollArea` layout pitfalls (`display: table` breaking `flex-1`/`truncate`, `max-h-[88dvh]` collapse in modals, double scrollbars from global CSS, DOM warnings from leaked RN props).

**Non-Goals:**

- Replacing `ScrollView` in `ScreenContainer` (`src/features/app-shell/components/screen-container.tsx`).
- Implementing a cross-platform `ref` / `scrollTo` / `onScroll` bridge before a consumer needs it.
- Applying `scrollbar-gutter: stable` globally across Web.

## Decisions

### 1. Platform-Split `ScrollArea` (`@radix-ui/react-scroll-area` on Web, `ScrollView` on Native)

- **Files:** `src/ui/scroll-area.shared.ts`, `src/ui/scroll-area.tsx`, `src/ui/scroll-area.web.tsx`.
- **Rationale:** Metro automatically excludes `.web.tsx` from iOS/Android bundles, keeping native builds lean. Radix `ScrollArea` preserves native browser scrolling (wheel, touch, trackpad momentum) while rendering customizable overlay thumbs without layout shift.
- **Alternatives considered:**
  - _CSS-only scrollbars:_ simpler, but on Windows/Chrome classic scrollbars consume layout width, cannot fade in/out smoothly like shadcn `ScrollArea`, and Firefox styling is limited.
  - _`overlayscrollbars-react`:_ avoids Radix's `display: table` wrapper, but introduces a separate library ecosystem and stylesheet alongside Radix UI which the app already uses via `@rn-primitives/*`.

### 2. Explicit `nativeProps` Escape Hatch Instead of Extending Full `ScrollViewProps`

- **Contract in `src/ui/scroll-area.shared.ts`:**
  - `ScrollAreaOrientation = "vertical" | "horizontal" | "both"`.
  - `ScrollAreaScrollbarType = "auto" | "always" | "scroll" | "hover"`.
  - `ScrollAreaCommonProps`: `Pick<ScrollViewProps, "children" | "className" | "style" | "contentContainerClassName" | "contentContainerStyle" | "horizontal" | "showsVerticalScrollIndicator" | "showsHorizontalScrollIndicator" | "testID">`.
  - `ScrollAreaNativeProps`: `Omit<ScrollViewProps, keyof ScrollAreaCommonProps>`.
  - `ScrollAreaProps`: `ScrollAreaCommonProps` + `orientation?: ScrollAreaOrientation` + `scrollbarType?: ScrollAreaScrollbarType` + `nativeProps?: ScrollAreaNativeProps`.
  - **Axis resolution helper:** `resolveScrollAreaOrientation(orientation, horizontal)` computes `orientation ?? (horizontal ? "horizontal" : "vertical")` so explicit `orientation` always takes precedence over `horizontal`.
- **Web prop mapping (`src/ui/scroll-area.web.tsx`):**
  - Destructures `contentContainerClassName`, `contentContainerStyle`, `horizontal`, `orientation`, `scrollbarType`, `showsVerticalScrollIndicator`, `showsHorizontalScrollIndicator`, and `nativeProps: _nativeProps` explicitly so none of them leak onto Radix `ScrollArea.Root` DOM attributes.
  - Renders an inner `<View className={contentContainerClassName} style={contentContainerStyle}>{children}</View>` inside `ScrollArea.Viewport` so `contentContainerClassName` and `contentContainerStyle` work consistently with Native `ScrollView`.
- **Rationale:** Extending full `ScrollViewProps` directly at top level would allow callers to pass behavioral props (`onScroll`, `stickyHeaderIndices`, `refreshControl`) that silently no-op on Web, and would require stripping ~80 RN props before spreading onto Radix's DOM `Root`. Isolating native-only props inside `nativeProps` keeps call sites honest, lets `scroll-area.web.tsx` discard them via a single `nativeProps: _nativeProps` destructuring, and still gives full `ScrollView` power on Native.
- **Native default:** `scroll-area.tsx` defaults `keyboardShouldPersistTaps="handled"` (overridable via `nativeProps?.keyboardShouldPersistTaps`) so forms inside modals remain tappable while the keyboard is open.

### 3. Single-Source Dark-Only Scrollbar Tokens + Layered Global Web Fallback

- **Tokens (`design/tokens.css` & `src/global.css`):**
  - Add `--token-scrollbar-thumb: rgba(141, 152, 178, 0.24);` and `--token-scrollbar-thumb-hover: rgba(141, 152, 178, 0.42);` to `design/tokens.css`.
  - Map `--color-scrollbar-thumb: var(--token-scrollbar-thumb);` and `--color-scrollbar-thumb-hover: var(--token-scrollbar-thumb-hover);` in `@theme static` inside `src/global.css` so `tests/theme-tokens.test.ts` remains green with zero hardcoded colors in `src/global.css`.
- **Global web fallback (`src/global.css` under `@variant web` inside `@layer base`):**
  - Place the fallback rules inside `@layer base` so Tailwind v4 utility classes and Radix's unlayered viewport reset always win in the cascade.
  - Target `*:not([data-radix-scroll-area-viewport])` for `scrollbar-width: thin; scrollbar-color: var(--token-scrollbar-thumb) transparent;` (Firefox and modern Chromium/Safari) and `*:not([data-radix-scroll-area-viewport])::-webkit-scrollbar` (`width: 6px; height: 6px;`), `::-webkit-scrollbar-track` (`background: transparent;`), `::-webkit-scrollbar-thumb` (`background-color: var(--token-scrollbar-thumb); border-radius: 9999px;`), `::-webkit-scrollbar-thumb:hover` (`background-color: var(--token-scrollbar-thumb-hover);`).
  - **Why `:not([data-radix-scroll-area-viewport])` + `@layer base`:** Radix hides its native scrollbar via `[data-radix-scroll-area-viewport] { scrollbar-width: none; }` and `::-webkit-scrollbar { display: none; }`. Combining `@layer base` with `:not([data-radix-scroll-area-viewport])` guarantees the global fallback never re-enables a second native scrollbar inside `ScrollArea`.

### 4. Vertical-Only `display: table` Override, Focus, & Modal Flex Chain

- **Radix `display: table` fix:** Radix sets inline `style="min-width: 100%; display: table;"` on `[data-radix-scroll-area-viewport] > div`, which breaks `flex-1` and `truncate` in vertical containers.
  - Add `.mitavel-scroll-area-vertical > div { display: flex !important; flex-direction: column; min-height: 100%; width: 100%; }` in `src/global.css` under `@variant web`.
  - `!important` is required because inline `style` attributes cannot be overridden by normal selector specificity; the direct-child selector `> div` scopes it strictly to Radix's wrapper.
  - Apply `.mitavel-scroll-area-vertical` on `ScrollArea.Viewport` **only** when `resolvedOrientation === "vertical"` so `"horizontal"` and `"both"` retain `display: table` intrinsic width measurement.
- **Focus management on Web:** Radix `ScrollArea.Viewport` renders as a non-focusable `div` by default (we do not add `tabIndex` to `Viewport`), ensuring Radix `Dialog` initial focus lands on the modal's first interactive control or close button rather than the scroll viewport.
- **`SheetModalBody` integration (`src/ui/sheet-modal.shared.tsx`):**
  - Change `SheetModalBodyProps` to `ScrollAreaProps` (exposing `nativeProps?: ScrollAreaNativeProps` cleanly) and replace `ScrollView` with `ScrollArea`, keeping `className={cn("min-h-0 shrink", className)}` and `contentContainerClassName={cn("px-5 py-4", contentContainerClassName)}`. Existing call sites (`balance-override-modal.tsx`, `instrument-form-modal.tsx`, `sheet-modal.test.tsx`) only pass `contentContainerClassName` and `testID`, so no caller rewrites are needed.
  - On Web (`scroll-area.web.tsx`), `Root` uses `relative flex min-h-0 flex-col overflow-hidden` and `Viewport` uses `min-h-0 flex-1 overscroll-contain rounded-[inherit]` (avoiding `h-full` which can collapse inside `max-h-[88dvh]` flex dialogs).
  - Default `scrollbarType="scroll"` so touch/trackpad devices are not reliant on hover, and render `ScrollArea.Corner` only when `showVertical && showHorizontal`.

## Risks / Trade-offs

- **[Risk] Radix `@radix-ui/react-scroll-area` peer dependency or React 19 warning on install** -> Mitigation: Install the latest React 19-compatible `1.2.x` release and verify with `npm run check` and `npm test`.
- **[Risk] Flex collapse in Safari/Chrome inside `SheetModal` (`max-h-[88dvh]`)** -> Mitigation: Use `flex min-h-0 flex-col` on `Root` and `min-h-0 flex-1` on `Viewport` (not `h-full`), and verify both short (<1 screen) and long (2-3 screen) modal bodies manually in Chrome and Safari.
- **[Risk] Double scrollbars when combining global CSS scrollbar styles with Radix `ScrollArea`** -> Mitigation: Scope global rules with `:not([data-radix-scroll-area-viewport])` and verify in browser DevTools.
- **[Risk] Consumer passes `SheetModalBody` a native-only `ScrollView` prop directly** -> Mitigation: Check all current `SheetModalBody` usages in `src/` during implementation; route any native-only props through `nativeProps`.
