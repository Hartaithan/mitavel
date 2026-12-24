# Proposal

## Why

On Web, scrollable modals (`SheetModalBody`) and browser-scrolled controls (`Select`, `Popover`, `CalendarDateField`, `Textarea`) currently display default OS/browser scrollbars that clash with Mitavel's dark-only UI and shift layout on non-overlay platforms. Adding a cross-platform `ScrollArea` primitive backed by `@radix-ui/react-scroll-area` on Web and `ScrollView` on Native - alongside a unified dark-only web CSS scrollbar skin - replaces default browser scrollbars across the app without compromising native mobile scroll behavior or bundle size.

## What Changes

- Add semantic dark-only scrollbar tokens (`--token-scrollbar-thumb`, `--token-scrollbar-thumb-hover`) to `design/tokens.css` and wire them into `src/global.css`.
- Add a web-only base CSS scrollbar skin in `src/global.css` (`@variant web`) targeting native scrollable elements while explicitly excluding `[data-radix-scroll-area-viewport]` so Radix `ScrollArea` never exhibits double scrollbars.
- Add a cross-platform `ScrollArea` UI primitive (`src/ui/scroll-area.shared.ts`, `src/ui/scroll-area.tsx`, `src/ui/scroll-area.web.tsx`) exposing a shared cross-platform prop subset (`ScrollAreaCommonProps`), web-specific scrollbar options (`orientation`, `scrollbarType`), and an explicit `nativeProps?: ScrollAreaNativeProps` escape hatch for native-only `ScrollView` props.
- Migrate `SheetModalBody` in `src/ui/sheet-modal.shared.tsx` from `ScrollView` to `ScrollArea` with `overscroll-behavior: contain` and a vertical-only layout override so `flex-1` / `truncate` and `max-h-[88dvh]` modal sizing work cleanly on Web while preserving Native `ScrollView` behavior.
- Add unit tests for `ScrollArea` (native and web branches) and update `SheetModal` tests as needed.

### Out of Scope

- Migrating `ScreenContainer` (`src/features/app-shell/components/screen-container.tsx`) to `ScrollArea` - `ScreenContainer` remains on its existing `ScrollView`.
- Adding a cross-platform `ref` adapter (`scrollTo`, `scrollToEnd`, `onContentSizeChange`) or normalized cross-platform `onScroll` bridge on `ScrollArea` until a concrete consumer requires it.
- Applying global `scrollbar-gutter: stable` across all containers.
- Wrapping virtualized lists (`FlatList` / `FlashList`) in `ScrollArea` - future virtualized lists on Web will rely on the base CSS scrollbar skin.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `ui-primitives`: Add requirements for the cross-platform `ScrollArea` primitive (Radix overlay scrollbar on Web, `ScrollView` on Native, explicit `nativeProps` boundary, web base CSS scrollbar fallback) and update `SheetModal` body scrolling behavior to use `ScrollArea` without background overscroll chaining or double scrollbars.

## Impact

- **Dependencies:** Adds `@radix-ui/react-scroll-area` (used exclusively in `src/ui/scroll-area.web.tsx`, excluded from iOS/Android bundles via Metro `.web.tsx` resolution).
- **Styles & Tokens:** `design/tokens.css`, `src/global.css`.
- **UI Primitives:** `src/ui/scroll-area.shared.ts`, `src/ui/scroll-area.tsx`, `src/ui/scroll-area.web.tsx`, `src/ui/scroll-area.test.tsx`, `src/ui/sheet-modal.shared.tsx`, `src/ui/sheet-modal.test.tsx`.
- **No domain, store, database, or route changes.**
