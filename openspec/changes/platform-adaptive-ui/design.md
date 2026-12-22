# Design

## Context

See `proposal.md` for motivation and scope. Mitavel runs as an Expo app targeting iOS, Android, and client-side Web (`web.output: "single"` in `app.json` - pure SPA, no SSR). All forms (`InstrumentFormModal`, `BalanceOverrideModal`) live inside `SheetModal` overlays backed by `@rn-primitives/dialog` and root `<PortalHost />` in `src/app/_layout.tsx`. Viewport tiers are defined centrally in `src/constants/breakpoints.ts` (`TABLET_BREAKPOINT = 768`, `DESKTOP_BREAKPOINT = 1024`) and read via `useViewportLayout()`.

Visual tokens and dark-only Nocturnal Cobalt styling live in `design/DESIGN.md` and `design/tokens.css`, which remain the authoritative visual reference for all Web and Native interactive states in this change.

## Goals / Non-Goals

**Goals:**

- Eliminate form layout shifts when opening date pickers or selects on Web, iOS, and Android.
- Guarantee nested sheets (`CalendarDateField`, `Select`, `AlertDialog`) open reliably on top of an already-open `SheetModal` without native `<Modal>` collisions or gesture/pointer lockups.
- Keep consumer APIs in `src/features/form/` and `src/features/portfolio/` unchanged (plus optional `title`/`todayLabel` props for sheet headers) so no domain store, Zod schema, or read-model hook changes are required.
- Add zero new npm dependencies by composing existing `@rn-primitives/*`, `react-native-reanimated`, `react-native-gesture-handler`, and `react-native-ui-datepicker`.

**Non-Goals:**

- Adding native OS date/wheel pickers (`@react-native-community/datetimepicker`).
- Building `InfoPopover`, `ActionMenu`, or interactive chart scrubbers (deferred to `projection-dashboard` / `cash-flows-ui`).
- Modifying pure simulation engine, SQLite read store, or Zustand persistence layers.

## Decisions

### 1. Platform File Convention (`*.tsx` / `*.web.tsx` / `*.shared.ts[x]`)

- **Decision**: Split platform-adaptive primitives into `<name>.tsx` (Native default), `<name>.web.tsx` (Web, resolved automatically by Metro/Expo), and `<name>.shared.ts` (shared types, constants, pure helpers, context) or `<name>.shared.tsx` (shared JSX subcomponents such as headers/footers). As part of this change, rename `src/ui/toast-shared.tsx` to `src/ui/toast.shared.tsx` (updating `toast.tsx`, `toast.web.tsx`, and tests) so every platform-split primitive in `src/ui/` follows one uniform convention.
- **Rationale**: Keeps `src/ui/` flat (matching the no-barrel leaf-import rule in `AGENTS.md`), groups related files cleanly in file trees, avoids mixing `-shared` into component names, and prevents web/native bundle bleed.
- **Alternative considered**: Keeping `Platform.OS` branches in monolithic files (rejected - `sheet-modal.tsx` already reached 338 lines with tangled iOS/Android/Web conditionals).

### 2. Low-Level Native `BottomSheetSurface` (`src/ui/bottom-sheet-surface.tsx`)

- **Decision**: Extract a thin native-only surface primitive built on `@rn-primitives/dialog` (`Root`, `Portal`, `Overlay`, `Content`) and `react-native-reanimated` (`FadeIn`/`FadeOut` backdrop, `SlideInDown`/`SlideOutDown` sheet). It owns only:
  1. `layer: "modal" | "select" | "popover" | "alert"` mapped to `Z_INDEX_CLASS` in `src/constants/z-index.ts` (`z-50`, `z-[60]`, `z-[70]`, `z-[80]`).
  2. iOS `FullWindowOverlay` wrapped in a local `<GestureHandlerRootView style={{ flex: 1 }}>` so `react-native-gesture-handler` gestures work inside portaled overlays (because `FullWindowOverlay` creates a separate native window outside the root `GestureHandlerRootView`).
  3. Safe-area bottom padding via `useSafeAreaInsets()`.
  4. Android `BackHandler` listener invoking `onRequestClose` / `onOpenChange(false)` in strict LIFO order.
- **Rationale**: Avoids nesting full form `SheetModal` (with `KeyboardAvoidingView` and dirty-form swipe logic) inside itself for `CalendarDateField` and `Select`. Every nested sheet shares identical stacking, animation, and Back-button invariants.
- **Alternative considered**: Using React Native `<Modal>` for nested pickers (rejected - iOS cannot reliably present a `<Modal>` on top of another `<Modal>`).

### 3. `CalendarDateField` Split (Zero Layout Shift)

- **Web (`calendar-date-field.web.tsx`)**:
  - `>= 768px` (`!isMobile`): renders `Calendar` inside `@rn-primitives/popover` (`z-[70]`, `avoidCollisions`, `collisionPadding={12}`), anchored to `CalendarDateFieldTrigger` with optional `Today` shortcut button and `Escape` / outside-click dismissal.
  - `< 768px` (`isMobile`): renders `Calendar` inside a bottom-anchored CSS sheet overlay (`@rn-primitives/dialog`, `max-h-[88dvh]`, `pb-[env(safe-area-inset-bottom)]`) so the 296px grid never clips on narrow mobile browsers.
- **Native (`calendar-date-field.tsx`)**:
  - Renders `Calendar` (`react-native-ui-datepicker`) inside `BottomSheetSurface` (`layer="popover"`) with a compact header (caller-provided field `title`, optional `Today` button disabled/hidden when today is out of `[minDate, maxDate]`, and close button).
  - No `Gesture.Pan` wraps the calendar grid, guaranteeing calendar day taps and month/year switches are never intercepted on iOS.
- **Cleanup**: Delete unused `src/ui/date-picker.tsx`.
- **Consumer integration**: `FormDateField` passes `title={label}` and localized `todayLabel` from `useT()` so `src/ui/` stays free of hardcoded locale strings.

### 4. `Select` Split (`@rn-primitives/select` on Web, `BottomSheetSurface` on Native)

- **Web (`select.web.tsx`)**: Pure `@rn-primitives/select` (Radix Select) with `z-[60]`, trigger-width matching, keyboard navigation, typeahead, and scroll buttons.
- **Native (`select.tsx`)**: Preserves the exact compound API (`Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectLabel`, `Option`), backed by a small controlled context + `BottomSheetSurface` (`layer="select"`). Renders a header (optional `title` + close button) and a `ScrollView` (`max-h-[65%]`) of `min-h-12` (`48px`) touch rows with right-aligned check icons.
- **Rationale**: `@rn-primitives/select` on native measures trigger coordinates (`measureInWindow`) for popover positioning; overriding that into a `justify-end` scrollable sheet is fragile. A thin controlled context over `BottomSheetSurface` eliminates positioning bugs while keeping `FormSelectField` unchanged (except passing optional `title={label}`).

### 5. `SheetModal` & `Dialog` Split + Breakpoint SSOT & Swipe State Machine

- **CSS vs JS Breakpoint SSOT**:
  - Pin `--breakpoint-md: 768px;` and `--breakpoint-lg: 1024px;` in `src/global.css` inside `@theme static` (explicit `px` avoids Tailwind v4's default `rem` drift against `useWindowDimensions().width` when browser root font-size changes).
  - Add a unit test guard (`src/constants/breakpoints.test.ts`) that parses `src/global.css` and asserts `--breakpoint-md === TABLET_BREAKPOINT` (`768`) and `--breakpoint-lg === DESKTOP_BREAKPOINT` (`1024`) so CSS and TS breakpoints can never drift.
  - **CSS-first rule**: Use pure Tailwind responsive classes (`md:` / `lg:`) whenever the component tree is identical and only geometry/animation changes (`SheetModal`, `Dialog`, `AlertDialog` on Web -> zero JS re-renders and zero resize flash). Reserve `useViewportLayout()` strictly for structural tree switches (`CalendarDateField` Web switching between `@rn-primitives/popover` on `>= 768px` and `@rn-primitives/dialog` sheet on `< 768px`, `ResponsiveTabsShell`, `Toaster`).
- **Web (`sheet-modal.web.tsx`, `dialog.web.tsx`)**:
  - `SheetModal` uses `lg:` (`1024px`) CSS classes for centered dialog vs bottom CSS sheet (`max-h-[88dvh]`); `Dialog` uses `md:` (`768px`) CSS classes for centered dialog vs bottom CSS sheet.
  - Because `web.output: "single"` is client-only, structural `useViewportLayout()` branches incur no SSR hydration mismatch.
- **Native (`sheet-modal.tsx`, `dialog.tsx`)**:
  - `SheetModal` composes `BottomSheetSurface` (`layer="modal"`), renders a `36x4px` drag handle, wraps iOS content in `KeyboardAvoidingView` (`behavior="padding"`), and attaches `Gesture.Pan` **only to the drag handle and `SheetModalHeader`** (never `SheetModalBody`).
  - **Swipe state machine** (`"idle" | "dragging" | "closing"`): when downward drag exceeds threshold (`> 80px` or fast flick velocity), transition out of `"dragging"`, spring `translateY` back to `0` (if `onRequestClose` is provided, since a dirty-form confirmation may keep the sheet open) or animate out, and invoke `onRequestClose()` once without double-triggering or locking pointer events.

### 6. `AlertDialog` Split & Nested Stacking Parity

- **Web (`alert-dialog.web.tsx`)**: `@rn-primitives/alert-dialog` at `z-[80]`; `>= 768px` renders a compact centered dialog (`max-w-sm`) with horizontal right-aligned buttons; `< 768px` renders a compact bottom CSS sheet with stacked `48px` buttons.
- **Native (`alert-dialog.tsx`)**: Stays on `@rn-primitives/alert-dialog` (preserving `AlertDialogPrimitive` semantic roles and `Action`/`Cancel` contracts) while sharing the **exact same native overlay infrastructure** exported alongside `BottomSheetSurface` (`useAndroidBackHandler` for LIFO Android hardware Back dismissal, `FullWindowOverlay` + local `GestureHandlerRootView` on iOS, `Z_INDEX_CLASS.alert` `z-[80]`, `SlideInDown`/`SlideOutDown` + backdrop fade, and safe-area bottom padding). Styled as a compact confirmation bottom sheet (no drag handle, short header/description, full-width `48px` primary/destructive action above secondary Cancel).
- **Web nested close guard**: Retain `src/utils/modal-close-scheduler.web.ts` (1-frame `requestAnimationFrame` before unmounting parent `SheetModal` after `AlertDialog` confirms) so Radix releases `body` `pointer-events` and focus trap cleanly.

### 7. iOS `KeyboardAccessory` for Numeric Inputs

- **Decision**: Add `src/ui/keyboard-accessory.tsx` (renders RN `InputAccessoryView` on iOS with a top hairline border and right-aligned localized `Done` button calling `Keyboard.dismiss()`; returns `null` on Android) and `src/ui/keyboard-accessory.web.tsx` (returns `null`). Wire into `FormTextField` when `numeric={true}` using a stable `useId()`-derived `nativeID`.
- **Rationale**: iOS `decimal-pad` and `number-pad` lack a Return/Done key; Android already handles dismissal via `softwareKeyboardLayoutMode: "resize"` and system back/hide-keyboard controls.

### 8. `FilterChips` Split

- **Web (`filter-chips.web.tsx`)**: Wraps chips via `flex-wrap gap-2` with `cursor-pointer` and hover states so desktop mouse users can reach all chips (including longer `ru` labels) without horizontal drag scrolling.
- **Native (`filter-chips.tsx`)**: Keeps single-row horizontal `ScrollView` with momentum and `>= 44px` touch targets.

### 9. UI Mapping, States & Localization

- **Existing consumers**: `InstrumentFormModal` (`src/features/instrument-editor/`), `BalanceOverrideModal` (`src/features/balance-override/`), and `InstrumentFilterBar` (`src/features/portfolio/`) continue reading from `src/features/read-model/` and writing to `src/store/` without architectural changes.
- **Dirty & error states**: `DiscardChangesDialog` and `DeleteInstrumentDialog` work identically via `onRequestClose`; inline `FormFieldError` messages remain visible inside `SheetModalBody` without shifting when date/select sheets open or close.
- **Localization (`en` / `ru`)**: Add missing i18n keys (`common.today`, `common.done`, `common.close`) in `src/i18n/locales/en.ts` and `src/i18n/locales/ru.ts`; verify long Russian labels in `Select` rows, `AlertDialog` buttons, `FilterChips`, and date sheet headers at `390px`.

## Risks / Trade-offs

- **[Risk] iOS `FullWindowOverlay` swallowing touches or breaking `Gesture.Pan` in nested sheets** -> Mitigation: Wrap `FullWindowOverlay` contents in a local `<GestureHandlerRootView style={{ flex: 1 }}>` inside `BottomSheetSurface`, attach `Gesture.Pan` exclusively to the drag handle and header (never calendar or scroll body), and verify manually on iOS simulator/device.
- **[Risk] Android `AlertDialog` overlay `pointerEvents` conflict over open `SheetModal`** -> Mitigation: Keep all overlays on `@rn-primitives/portal` root `<PortalHost />` with explicit `Z_INDEX_CLASS` ordering (`modal < select < popover < alert`) and verify `DiscardChangesDialog` / `DeleteInstrumentDialog` tap targets on Android.
- **[Risk] Scroll position jumping inside `SheetModalBody` after iOS keyboard accessory or nested sheet closes** -> Mitigation: Keep `SheetModalBody` mounted while nested pickers open (portal renders siblings without unmounting the form) and verify scroll stability in manual QA.
- **[Risk] Removing `src/ui/date-picker.tsx` breaking external imports** -> Mitigation: Verified via codebase search that `src/ui/date-picker.tsx` has zero consumers; re-verify with `rg` and `npm run check` during implementation.

## Migration Plan

1. Sync platform-adaptive UI rules and file convention into `design/DESIGN.md`.
2. Update `src/constants/z-index.ts` and i18n keys (`en`/`ru`).
3. Introduce `src/ui/bottom-sheet-surface.tsx` (P0 foundation).
4. Split `CalendarDateField` (and remove `src/ui/date-picker.tsx`) and `Select` (P0).
5. Split `SheetModal`, `Dialog`, `AlertDialog`, and add iOS `KeyboardAccessory` (P1).
6. Split `FilterChips` (P2).
7. Run `npm run check` and `npm test` after every atomic task. Rollback of any individual primitive is isolated to its `src/ui/<name>.*` files because consumer APIs remain backwards-compatible.
