# Tasks

## 1. Documentation, Z-Index Layers & Shared Foundation

- [x] 1.1 Sync platform-adaptive UI rules (Web vs Native presentation, nested sheet stacking, breakpoint SSOT, and `*.tsx` / `*.web.tsx` / `*.shared.ts[x]` file convention) into `design/DESIGN.md`; verify `design/DESIGN.md` aligns with `openspec/changes/platform-adaptive-ui/design.md` and `spec.md`.
- [x] 1.2 Pin `--breakpoint-md: 768px` and `--breakpoint-lg: 1024px` in `src/global.css` `@theme static` and add `src/constants/breakpoints.test.ts` asserting CSS breakpoints match `src/constants/breakpoints.ts`; expand `src/constants/z-index.ts` with `popover` (`z-[70]`) and `alert` (`z-[80]`) layers; rename `src/ui/toast-shared.tsx` to `src/ui/toast.shared.tsx` (updating `src/ui/toast.tsx`, `src/ui/toast.web.tsx`, and tests); add any missing `en`/`ru` i18n keys (`common.today`, `common.done`, `common.close`) in `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts`; verify with `npm run check` and `npm test`.
- [x] 1.3 Implement native low-level `src/ui/bottom-sheet-surface.tsx` (over `@rn-primitives/dialog` + `@rn-primitives/portal` with `layer` z-index mapping, iOS `FullWindowOverlay` wrapped in local `GestureHandlerRootView`, `SlideInDown`/`SlideOutDown` + backdrop fade, safe-area bottom inset, and reusable LIFO Android `BackHandler` + native overlay frame helpers shared with `AlertDialog`) with unit test coverage for layer/back-handler behavior, and verify with `npm run check` and `npm test`.

## 2. P0 - Platform-Adaptive CalendarDateField and Select

- [x] 2.1 Split `CalendarDateField` into `src/ui/calendar-date-field.shared.ts`, `src/ui/calendar-date-field.web.tsx` (`>= 768px` `@rn-primitives/popover` at `z-[70]` with `Today` action and `Escape` dismiss; `< 768px` bottom CSS sheet), and `src/ui/calendar-date-field.tsx` (`BottomSheetSurface` with `layer="popover"`, header with `title`/`Today`/close, and `Calendar` grid without `Gesture.Pan` wrapping); update `src/features/form/components/form-date-field.tsx` to pass localized `title` and `todayLabel`, remove unused `src/ui/date-picker.tsx`, add/update unit tests for date selection and `Today` bounds, and verify with `npm run check` and `npm test`.
- [x] 2.2 Split `Select` into `src/ui/select.shared.ts`, `src/ui/select.web.tsx` (clean `@rn-primitives/select` without native wrappers), and `src/ui/select.tsx` (same compound API backed by controlled context + `BottomSheetSurface` `layer="select"` with header `title`, `ScrollView`, and `48px` option rows); update `src/features/form/components/form-select-field.tsx` to pass `title={label}`, add unit tests for selection/dismissal, and verify with `npm run check` and `npm test`.

## 3. P1 - Platform-Adaptive SheetModal, Dialog, AlertDialog & iOS KeyboardAccessory

- [x] 3.1 Split `SheetModal` into `src/ui/sheet-modal.shared.tsx`, `src/ui/sheet-modal.web.tsx` (`>= 1024px` centered dialog / `< 1024px` CSS bottom sheet, using CSS responsive classes where possible for smooth resize), and `src/ui/sheet-modal.tsx` (composing `BottomSheetSurface` `layer="modal"`, drag handle, header-only `Gesture.Pan` with `idle | dragging | closing` state machine invoking `onRequestClose`, and iOS `KeyboardAvoidingView`); add unit tests for dismiss/state-machine transitions and verify with `npm run check` and `npm test`.
- [x] 3.2 Split `Dialog` (`src/ui/dialog.shared.tsx`, `src/ui/dialog.web.tsx`, `src/ui/dialog.tsx`) and `AlertDialog` (`src/ui/alert-dialog.shared.tsx`, `src/ui/alert-dialog.web.tsx` with `>= 768px` centered dialog / `< 768px` bottom CSS sheet, and `src/ui/alert-dialog.tsx` as compact confirmation bottom sheet over `@rn-primitives/alert-dialog` sharing `BottomSheetSurface`'s `z-[80]` layer, iOS `FullWindowOverlay`, and LIFO Android `BackHandler`); verify nested `DiscardChangesDialog` / `DeleteInstrumentDialog` with `modal-close-scheduler.web.ts` via unit tests, `npm run check`, and `npm test`.
- [ ] 3.3 Add `src/ui/keyboard-accessory.tsx` (iOS `InputAccessoryView` with localized `Done` button calling `Keyboard.dismiss()`, `null` on Android) and `src/ui/keyboard-accessory.web.tsx` (`null`), wire into `src/features/form/components/form-text-field.tsx` for `numeric` fields using `useId()`, and verify with `npm run check` and `npm test`.

## 4. P2 - Platform-Adaptive FilterChips & Final Verification

- [ ] 4.1 Split `FilterChips` into `src/ui/filter-chips.shared.ts`, `src/ui/filter-chips.web.tsx` (`flex-wrap` layout with pointer/hover affordances), and `src/ui/filter-chips.tsx` (single-row horizontal `ScrollView` with `>= 44px` hit targets); verify with `npm run check` and `npm test`.
- [ ] 4.2 Run full static verification (`npm run check` and `npm test`) and confirm all modified primitives in `InstrumentFormModal`, `BalanceOverrideModal`, and `InstrumentFilterBar` compile cleanly with zero unused imports or regressions.

## Workflow follow-up

- Archive the change via `openspec-archive-change` once implementation and manual Web/iOS/Android verification are complete.
