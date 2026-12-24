# Proposal

## Why

Interactive UI primitives in `src/ui/` currently share a single cross-platform implementation with scattered `Platform.OS` branches, causing severe usability regressions on both Web and Native. Most visibly, `CalendarDateField` expands a full calendar inline inside modal forms, triggering large layout jumps that push fields out of view; meanwhile `Select` renders a web-style floating box over mobile forms, `SheetModal` lacks native swipe-to-dismiss gestures and drag handles, iOS numeric keyboards lack a dismiss toolbar, and horizontal `FilterChips` cannot be scrolled easily with a desktop mouse.

Separating interactive primitives cleanly into platform-specific files (`*.tsx` for Native, `*.web.tsx` for Web, `*.shared.ts[x]` for shared contracts) while preserving a single consumer API fixes these UX defects now - before `cash-flows-ui`, `maturity-planning-ui`, and `projection-dashboard` build additional forms and overlays on top of `src/ui/`.

## What Changes

- **Platform File Convention (`*.tsx` / `*.web.tsx` / `*.shared.ts[x]`)**: Standardize all platform-split UI primitives on dot-suffixed shared modules (aligning with Metro's `.web.tsx` resolution), including renaming `src/ui/toast-shared.tsx` to `src/ui/toast.shared.tsx`, while keeping consumer imports under `@/ui/<name>` unchanged.
- **Native `BottomSheetSurface` Primitive**: Extract a lightweight native-only overlay surface (`src/ui/bottom-sheet-surface.tsx`) built on `@rn-primitives/dialog` and `@rn-primitives/portal` with explicit z-index layers (`modal`, `select`, `popover`, `alert`), LIFO Android `BackHandler` stacking, safe-area padding, and iOS `FullWindowOverlay` + local `GestureHandlerRootView` support so nested sheets (date picker, select picker, confirmations) reliably open on top of an already-open `SheetModal` without using React Native `<Modal>`.
- **BREAKING - Platform-Adaptive `CalendarDateField` (Zero Layout Shift)**: Replace inline calendar expansion in `CalendarDateField` with:
  - Web (`>= 768px`): floating `@rn-primitives/popover` anchored to the trigger (`z-[70]`), with a `Today` shortcut and `Escape` / outside-click dismissal.
  - Mobile Web (`< 768px`): bottom-anchored CSS sheet overlay.
  - Native (iOS/Android): nested calendar-grid bottom sheet rendered over `BottomSheetSurface` (`layer="popover"`) with field title header, `Today` shortcut, and zero form layout shift.
  - Remove the unused duplicate `src/ui/date-picker.tsx`.
- **Platform-Adaptive `Select`**: Keep `@rn-primitives/select` (Radix Select) on Web (`select.web.tsx`), and implement Native `Select` (`select.tsx`) as a scrollable picker bottom sheet over `BottomSheetSurface` (`layer="select"`) with the same compound API, field title header, large touch rows, and active check indicator.
- **Platform-Adaptive `SheetModal` and `Dialog`**: Split `SheetModal` and `Dialog` into Web (`>= 1024px` centered dialog / `< 1024px` CSS sheet for `SheetModal`; `>= 768px` centered dialog / `< 768px` CSS sheet for `Dialog`) and Native (`BottomSheetSurface` + drag handle + header-only `Gesture.Pan` swipe-to-dismiss with an explicit `idle | dragging | closing` state machine invoking `onRequestClose` + keyboard avoidance).
- **Platform-Adaptive `AlertDialog`**: Split `AlertDialog` into Web (`>= 768px` centered dialog / `< 768px` compact bottom sheet, retaining `modal-close-scheduler.web.ts` for Radix layer release) and Native (compact confirmation bottom sheet over `@rn-primitives/alert-dialog` with stacked full-width action buttons).
- **iOS Numeric Keyboard Accessory (`KeyboardAccessory`)**: Add an iOS-only `InputAccessoryView` toolbar with a localized `Done` dismiss action (no-op on Web and Android, where `softwareKeyboardLayoutMode: "resize"` applies) and wire it into `FormTextField` for numeric inputs.
- **Platform-Adaptive `FilterChips`**: Split `FilterChips` into Web (`flex-wrap` with pointer/hover affordances so desktop mouse users never lose overflowing chips) and Native (single-row horizontal scroll with momentum).
- **Z-Index Layer Tokens & Documentation Sync**: Expand `src/constants/z-index.ts` with `popover` and `alert` layers and sync `design/DESIGN.md`.

### Out of Scope

- Native OS date/wheel pickers requiring new native dependencies (e.g., `@react-native-community/datetimepicker`).
- Upcoming `Overview` / `Cash Flows` primitives not yet consumed by screens (`InfoPopover`, `ActionMenu`, interactive chart scrubbers/tooltips) - those will follow the established convention when `projection-dashboard` and `cash-flows-ui` are proposed.
- Static/presentational primitives (`Text`, `Card`, `Badge`, `Banner`, `Separator`, `InsetWell`, `SectionHeader`, `EmptyState`, `Progress`, `Icon`) and simple shared controls (`Button`, `Switch`, `SegmentedControl`, `RadioGroup`, `Collapsible`, `FormField`).

## Capabilities

### New Capabilities

_(None - all requirements belong to the existing `ui-primitives` capability.)_

### Modified Capabilities

- `ui-primitives`: Replace inline `CalendarDateField` expansion with zero-layout-shift platform-adaptive presentation; define platform-adaptive Web vs Native behavior for `Select`, `SheetModal`, `Dialog`, `AlertDialog`, and `FilterChips`; specify nested bottom-sheet stacking invariants (`BottomSheetSurface`), iOS numeric keyboard dismissal accessory, and the `*.tsx` / `*.web.tsx` / `*.shared.ts[x]` split convention.

## Impact

- **UI Layer (`src/ui/`)**: `bottom-sheet-surface.tsx` (new), `calendar-date-field.{tsx,web.tsx,shared.ts}`, `select.{tsx,web.tsx,shared.ts}`, `sheet-modal.{tsx,web.tsx,shared.tsx}`, `dialog.{tsx,web.tsx,shared.tsx}`, `alert-dialog.{tsx,web.tsx,shared.tsx}`, `filter-chips.{tsx,web.tsx,shared.ts}`, `keyboard-accessory.{tsx,web.tsx}`, rename `src/ui/toast-shared.tsx` -> `src/ui/toast.shared.tsx`, removal of unused `src/ui/date-picker.tsx`.
- **Form Layer (`src/features/form/`)**: `FormDateField` passes field title and `Today` label into `CalendarDateField`; `FormSelectField` passes field title into `Select`; `FormTextField` wires iOS `KeyboardAccessory` for `numeric` inputs.
- **Constants & i18n**: `src/constants/z-index.ts` adds `popover` and `alert` layers; `src/i18n/` adds minimal labels for `Today` / `Done` / close accessibility labels where missing.
- **Dependencies**: Zero new npm dependencies required (uses existing `@rn-primitives/*`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-ui-datepicker`).
- **Design & Docs**: `design/DESIGN.md` updated to document platform-adaptive interactive patterns and the `*.tsx` / `*.web.tsx` / `*.shared.ts[x]` convention.
