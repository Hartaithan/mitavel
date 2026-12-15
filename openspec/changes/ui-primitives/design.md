# Design

## Context

See [proposal.md](./proposal.md) for motivation and scope, and [spec.md](./specs/ui-primitives/spec.md) for normative requirements.

Current repository state:

- `src/ui/` contains CLI-generated RNR primitives (`text.tsx`, `button.tsx`, `input.tsx`, `popover.tsx`, `native-only-animated-view.tsx`) and hand-authored `calendar.tsx` + `date-picker.tsx`.
- `src/providers/root.tsx` already mounts `<PortalHost />` from `@rn-primitives/portal` at the app root.
- `src/global.css` imports `design/tokens.css` and exposes all `--color-*` semantic variables inside `@theme static`.
- `src/hooks/use-viewport-layout.ts` exposes `isDesktop` (`>= 1024px`).

Visual reference:

- `design/DESIGN.md` (Section 2 Color System, Section 5 Spacing/Radius/Borders, Section 6 Iconography, Section 7 Component & State Patterns, Section 10 Accessibility).
- `design/mockups/shared/kit.js` and `design/mockups/{overview,portfolio,maturities,settings}/index.html`.

## Goals / Non-Goals

**Goals:**

- Maximize reuse of battle-tested `@rn-primitives/*` primitives installed via `@react-native-reusables/cli`.
- Design every custom Mitavel primitive in `src/ui/` as a composable compound component (shadcn/ui & React Native Reusables idiom) rather than a monolithic prop-driven wrapper.
- Align every primitive with `design/DESIGN.md` tokens and `44x44px` touch targets while keeping `src/ui/` strictly domain-free and locale-string-free.
- Eliminate native `Modal` vs root `<PortalHost />` z-index conflicts by building `SheetModal` on `@rn-primitives/dialog`.

**Non-Goals:**

- Building screen-specific domain components, charts, or store-connected hooks.
- Customizing CLI-generated RNR files beyond explicit design-system needs (only `badge.tsx` adds Mitavel financial semantic variants; all other CLI files stay untouched).

## Decisions

### 1. Shared Flexibility Contract Across `src/ui/`

Every custom primitive and subcomponent in `src/ui/` MUST satisfy four rules:

1. **`TextClassContext.Provider`**: In React Native, `color` does not cascade via CSS. Every container that sets or switches text color (`Badge`, `Banner`, `FilterChipsItem`, `SegmentedControlItem`) wraps `children` in `TextClassContext.Provider` so nested `<Text>` automatically inherits the correct color and typography.
2. **`cn()` + native prop & `ref` forwarding**: Each subcomponent extends the underlying React Native / RNR prop type (`ViewProps`, `PressableProps`, `TextProps`, etc.), passes `className` last into `cn(variants(...), className)`, and forwards `...props` and `ref`.
3. **Zero hardcoded locale copy or domain logic**: Primitives never hardcode English/Russian UI strings (such as `"Pick"` / `"Hide"`) or import from `src/store/`, `src/i18n/`, or `src/features/`.
4. **Compound subcomponents over monolithic props**: Prefer explicit slots (`Header`, `Body`, `Footer`, `Icon`, `Content`, `Title`, `Description`, `Action`, `Item`, `Trigger`, `Value`) over prop bags (`title`, `description`, `action`, `options`, `renderItem`).

### 2. RNR CLI Components vs Mitavel Compound Wrappers

| Layer                                            | Files in `src/ui/`                                                                                                                                                                                                                       | Notes                                                                                                                                                                                              |
| :----------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CLI-installed RNR primitives (untouched)         | `card.tsx`, `switch.tsx`, `label.tsx`, `separator.tsx`, `collapsible.tsx`, `dialog.tsx`, `alert-dialog.tsx`, `select.tsx`, `toggle-group.tsx`, `progress.tsx`, `radio-group.tsx`, `textarea.tsx`                                         | Provides native + web accessibility roles, keyboard navigation (`Escape`, arrow keys), and `@rn-primitives/portal` integration.                                                                    |
| CLI-installed RNR primitive (minimally extended) | `badge.tsx`                                                                                                                                                                                                                              | Adds `positive`, `negative`, and `warning` CVA variants (`bg-positive-muted text-positive`, `bg-negative-muted text-negative`, `bg-warning-muted text-warning`) with matching `badgeTextVariants`. |
| Compound Mitavel primitives                      | `inset-well.tsx`, `section-header.tsx`, `empty-state.tsx`, `banner.tsx`, `form-field.tsx`, `filter-chips.tsx`, `segmented-control.tsx`, `sheet-modal.tsx`, `calendar-date-field.tsx`, `toast.tsx` (+ `src/providers/toast-provider.tsx`) | Thin composable wrappers implementing Nocturnal Cobalt patterns across all 4 mockups.                                                                                                              |

### 3. Compound `SheetModal` Built on RNR `Dialog` (`@rn-primitives/dialog`)

- **Exports**: `SheetModal`, `SheetModalTrigger`, `SheetModalClose`, `SheetModalContent`, `SheetModalHeader`, `SheetModalTitle`, `SheetModalDescription`, `SheetModalBody`, `SheetModalFooter`.
- **Portal & layering**: Composes `@rn-primitives/dialog` (`src/ui/dialog.tsx`), rendering into the root `<PortalHost />` so RNR `Select` dropdowns (layered at `z-[60]` above `Dialog`'s `z-50`) and `AlertDialog` confirmations opened from inside `SheetModal` stack cleanly above it on iOS, Android, and Web without `SelectContent` scroll/clicks triggering `Dialog` outside-interaction dismissal on Web.
- **Responsive layout** (via `useViewportLayout().isDesktop`):
  - Mobile (`< 1024px`): bottom-anchored sheet (`rounded-t-[24px]`, `max-h-[88%]`, `flex-col overflow-hidden`, `KeyboardAvoidingView` with `Platform.OS === "ios" ? "padding" : undefined` paired with `android.softwareKeyboardLayoutMode: "resize"` in `app.json`, bottom padding accounting for `useSafeAreaInsets().bottom` so `SheetModalFooter` clears the home indicator on iOS/Android).
  - Desktop (`>= 1024px`): centered dialog (`rounded-[24px]`, `flex-col overflow-hidden`, default `max-w-lg` overridable via `className` on `SheetModalContent`), no `KeyboardAvoidingView` wrapper.
  - `SheetModalBody` wraps a `ScrollView` with `className="min-h-0 flex-shrink"` (avoiding `flex-1` collapse inside a `max-h-[88%]` container without fixed height on Android/Web) and `keyboardShouldPersistTaps="handled"`; `SheetModalHeader` and `SheetModalFooter` stay fixed outside the scroll region; default close control (`SheetModalClose`) meets `>= 44x44px` touch target (`min-w-[44px] min-h-[44px]`).
- **Explicit close interception & Android hardware Back**: In `@rn-primitives/dialog`, backdrop tap and `Escape` invoke `onOpenChange(false)`. `SheetModal` wraps `onOpenChange` explicitly so `onRequestClose` intercepts before closing, and registers a native Android `BackHandler.addEventListener("hardwareBackPress", ...)` while `open === true` calling `handleOpenChange(false)` and returning `true` (so Android Back never pops the underlying Expo Router screen):
  ```ts
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && onRequestClose) {
      onRequestClose();
      return;
    }
    onOpenChange?.(nextOpen);
  };
  ```

### 4. Compound `Banner`, `FormField`, and `InsetWell`

- **`Banner` (`src/ui/banner.tsx`)**:
  - Exports: `Banner`, `BannerIcon`, `BannerContent`, `BannerTitle`, `BannerDescription`, `BannerAction`.
  - `BannerContext` provides `variant: "info" | "positive" | "warning" | "negative"`.
  - `BannerIcon` renders a tone-matched default `lucide-react-native` icon when `children` are omitted (enforcing the Non-Color-Only rule by default), or renders caller-provided `children`.
  - Wraps content in `TextClassContext.Provider` with variant text styling.
- **`FormField` (`src/ui/form-field.tsx`)**:
  - Exports: `FormField`, `FormFieldLabel`, `FormFieldControl`, `FormFieldDescription`, `FormFieldError`, and `useFormField()`.
  - `FormFieldContext` generates stable IDs (`labelId`, `descriptionId`, `errorId`) via `useId()` and passes `{ labelId, descriptionId, errorId, invalid }` to subcomponents and `useFormField()`.
  - `FormFieldLabel` composes RNR `Label` with `nativeID={labelId}`; `FormFieldControl` (built on `@rn-primitives/slot`) expects a single direct child element (`Input`, `Textarea`, `SelectTrigger`, `CalendarDateFieldTrigger`) that forwards `aria-labelledby={labelId}`, `aria-describedby`, and `aria-invalid={invalid}` (never a Fragment); `FormFieldError` renders with `role="alert"` and `text-destructive` only when `children` is non-empty.
- **`InsetWell` (`src/ui/inset-well.tsx`)**:
  - Single container component with CVA `padding: "none" | "sm" | "md"` (default `"md"` -> `p-4`), `rounded-inset border border-border-subtle bg-surface-inset`, overridable via `className`.
- **`SectionHeader` (`src/ui/section-header.tsx`)**:
  - Exports: `SectionHeader`, `SectionHeaderContent`, `SectionHeaderTitle`, `SectionHeaderDescription`, `SectionHeaderAction`.
  - Pairs left `min-w-0 flex-1` title/description with `shrink-0` right action slot so long `ru` titles never push or clip right-aligned actions.
- **`EmptyState` (`src/ui/empty-state.tsx`)**:
  - Exports: `EmptyState`, `EmptyStateIcon`, `EmptyStateTitle`, `EmptyStateDescription`, `EmptyStateActions`.
  - Centered `rounded-hero border border-border-subtle bg-card` container with a `48px` circular `bg-secondary` emblem (`EmptyStateIcon`), calm title/description typography, and flexible action row (`EmptyStateActions`).

### 5. Compound `Toast` (`@rn-primitives/toast`) and `ToastProvider`

- **`Toast` (`src/ui/toast.tsx`)**:
  - Built on `@rn-primitives/toast`.
  - Exports: `Toast`, `ToastIcon`, `ToastTitle`, `ToastDescription`, `ToastAction`, `ToastClose`.
  - Uses `ToastContext` (`variant: "default" | "positive" | "warning" | "negative"`) and `TextClassContext.Provider`; `ToastIcon` renders a default tone indicator/icon when `children` are omitted (Non-Color-Only). Styled with frosted glass surface (`bg-popover` / `border-glass-border`, `rounded-full` or `rounded-2xl`) and subtle enter/exit animation via `react-native-reanimated` (`FadeInUp` / `FadeOutUp`, respecting `ReduceMotion.System`).
- **`ToastProvider`, `ToastViewport` & `useToast()` (`src/providers/toast-provider.tsx`)**:
  - `ToastProvider` mounts in `src/providers/root.tsx`, while `ToastViewport` mounts in `src/app/_layout.tsx` **after** `<PortalHost />` (with `z-[100]` and `pointerEvents="box-none"` on every wrapper `View`) so toasts always layer above `SheetModal`, `Select`, and `AlertDialog` on iOS, Android, and Web without blocking taps on header/controls outside the toast surface.
  - Manages active transient toast state (`showToast({ title, description?, variant?, durationMs?, action?: { label: string; onPress: () => void } })`, `dismissToast()`), replaces any previous active toast while resetting the auto-dismiss timer (default `3000ms`), and respects `useSafeAreaInsets().top` on mobile and top-right positioning on desktop (`>= 1024px`).

### 6. Compound `FilterChips`, `SegmentedControl`, and `CalendarDateField`

- **`FilterChips` (`src/ui/filter-chips.tsx`)**:
  - Exports: `FilterChips`, `FilterChipsItem`.
  - Wraps horizontal `ScrollView` (`showsHorizontalScrollIndicator={false}`) + RNR `ToggleGroup` (`type="single"`).
  - Root `FilterChips` guards `onValueChange` via a pure helper (`guardSingleSelection` in `src/utils/toggle-selection.ts`) so tapping the already-active item never emits an empty selection.
  - `FilterChipsItem` uses a `min-h-[44px]` pressable wrapper with a vertically centered `h-8 rounded-full` visual pill inside so the hit area is `>= 44px` consistently across iOS, Android, and Web (where Radix `<button>` ignores RN `hitSlop`), and wraps children in `TextClassContext.Provider` (active: `bg-chip-active text-chip-active-foreground`; inactive: `bg-secondary text-muted-foreground`), allowing plain text, icons, or `<Badge>` counts as children.
- **`SegmentedControl` (`src/ui/segmented-control.tsx`)**:
  - Exports: `SegmentedControl`, `SegmentedControlItem`.
  - Wraps RNR `ToggleGroup` (`type="single"`) inside `rounded-xl border border-border bg-surface-inset p-1` with the same guarded single-selection helper and `TextClassContext.Provider` per item.
- **`CalendarDateField` (`src/ui/calendar-date-field.tsx`)**:
  - Exports: `CalendarDateField`, `CalendarDateFieldTrigger`, `CalendarDateFieldValue`, `CalendarDateFieldContent`.
  - `CalendarDateFieldContext` shares `{ value, onChange, open, setOpen, closeOnSelect, minDate, maxDate, disabled }` with `closeOnSelect = true` by default (automatically collapsing the inline calendar after a date is selected unless `closeOnSelect={false}`).
  - `CalendarDateFieldTrigger` renders a `min-h-[44px]` pressable trigger with a calendar icon + chevron (no hardcoded `"Pick"` / `"Hide"` text; callers can also pass custom children).
  - `CalendarDateFieldValue` displays `formatDate ? formatDate(value) : value`, falling back to caller-provided `placeholder`.
  - `CalendarDateFieldContent` renders the inline expandable `Calendar` (`src/ui/calendar.tsx`, backed by `react-native-ui-datepicker`) inside a bordered `bg-surface-inset` well, parsing and emitting strictly timezone-free `YYYY-MM-DD` strings via a pure normalization helper.

## Risks / Trade-offs

- **RNR CLI installation may install peer versions or overwrite `src/ui/text.tsx` if prompted** -> Mitigation: Install only the new component names via `@react-native-reusables/cli`, verify `git diff` leaves existing `src/ui/text.tsx`, `button.tsx`, `input.tsx`, `popover.tsx` untouched, and run `npm run check`.
- **Nested `Select` dropdown scrolling inside `SheetModal` on small mobile screens** -> Mitigation: Configure RNR `SelectContent` with `max-h-60` and `ScrollView` inside its portal content so long instrument lists stay scrollable on `390px` viewports.
- **React Compiler compatibility with `@rn-primitives/*` wrappers** -> Mitigation: Keep all custom wrappers strictly pure functional components with explicit typed interfaces and run `npm run check` (ESLint + `tsc --noemit`) after every task.
