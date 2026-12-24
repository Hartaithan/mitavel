# Tasks

## 1. Dependency, Tokens, and Web Base Scrollbar Skin

- [ ] 1.1 Install `@radix-ui/react-scroll-area` in `package.json` and verify package installation and `npm run check` pass cleanly.
- [ ] 1.2 Add dark-only `--token-scrollbar-thumb` (`rgba(141, 152, 178, 0.24)`) and `--token-scrollbar-thumb-hover` (`rgba(141, 152, 178, 0.42)`) tokens to `design/tokens.css`, map them in `@theme static` in `src/global.css`, add the `@variant web` `@layer base` thin scrollbar skin scoped with `*:not([data-radix-scroll-area-viewport])` (`scrollbar-width: thin`, `scrollbar-color`, `::-webkit-scrollbar*` using only token variables and `transparent`) and the `.mitavel-scroll-area-vertical > div` override in `src/global.css`, and verify `npm run check` and `npm test -- tests/theme-tokens.test.ts` pass.

## 2. Cross-Platform ScrollArea Primitive

- [ ] 2.1 Implement `src/ui/scroll-area.shared.ts` (`ScrollAreaOrientation`, `ScrollAreaScrollbarType`, `ScrollAreaCommonProps`, `ScrollAreaNativeProps`, `ScrollAreaProps`, `resolveScrollAreaOrientation`), `src/ui/scroll-area.tsx` (Native `ScrollView` with default `keyboardShouldPersistTaps="handled"` and `nativeProps` forwarding), `src/ui/scroll-area.web.tsx` (Radix `ScrollArea` mapping `contentContainerClassName`/`contentContainerStyle` to an inner `View`, stripping `nativeProps`, conditional `.mitavel-scroll-area-vertical`, `overscroll-contain`, indicator visibility flags, and conditional `Corner`), and unit tests in `src/ui/scroll-area.test.tsx` covering Native and Web branches (axis precedence, indicator flags, `nativeProps` forwarding vs stripping, inner content wrapper, conditional `Corner`); verify `npm run check` and `npm test -- src/ui/scroll-area.test.tsx` pass.

## 3. SheetModalBody Integration

- [ ] 3.1 Migrate `SheetModalBody` and `SheetModalBodyProps` (`ScrollAreaProps`) in `src/ui/sheet-modal.shared.tsx` from `ScrollView` to `ScrollArea`, add/update tests in `src/ui/sheet-modal.test.tsx` verifying `SheetModalBody` renders `ScrollArea` and forwards `contentContainerClassName`, `testID`, and `nativeProps`, and verify `npm run check` and `npm test` pass across the full suite.

## Workflow follow-up

- Manual visual verification by the user in Chrome, Safari, and iOS/Android: short (<1 screen) and long (2-3 screen) `SheetModalBody` content inside `max-h-[88dvh]`, nested `Select` and `Textarea` scrolling, Tab/focus navigation, thin web scrollbar styling on `Select`/`Popover`/`Textarea`, and absence of double scrollbars.
- Archive the change via `openspec-archive-change` once verification is complete.
