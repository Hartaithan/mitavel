# ui-primitives Specification

## Purpose

Provides the shared cross-platform, composable (compound, shadcn/RNR-style) UI primitive library in `src/ui/` built on `@rn-primitives/*` / React Native Reusables and `design/DESIGN.md` tokens for reuse across all Mitavel screens and modal forms.

## Requirements

### Requirement: Core RNR Primitives Installed in UI Layer

The UI layer SHALL provide installed, type-safe React Native Reusables primitives backed by `@rn-primitives/*` (`Card`, `Badge`, `Switch`, `Label`, `Separator`, `Collapsible`, `Dialog`, `AlertDialog`, `Select`, `ToggleGroup`, `Progress`, `RadioGroup`, and `Textarea`) inheriting the project's dark-only semantic theme tokens across iOS, Android, and Web.

#### Scenario: Importing and rendering core primitives across platforms

- **WHEN** a feature screen imports `Card`, `Badge`, `Switch`, `Label`, `Separator`, `Collapsible`, `Dialog`, `AlertDialog`, `Select`, `ToggleGroup`, `Progress`, `RadioGroup`, or `Textarea` from `src/ui/`
- **THEN** each primitive compiles under strict TypeScript and React Compiler, uses semantic Uniwind tokens without hardcoded hex values, and exposes accessible roles and states on iOS, Android, and Web

### Requirement: Composable Primitive Contract

Every custom primitive and subcomponent in `src/ui/` SHALL follow the shadcn/RNR compound composition contract: accepting `className` merged last via `cn()`, forwarding native props and `ref`, propagating active/semantic text styles via `TextClassContext.Provider` wherever text color changes, and containing zero hardcoded locale strings or domain/store dependencies.

#### Scenario: Customizing and composing primitives without prop proliferation

- **WHEN** a consumer composes nested `Text`, `Badge`, icon, or custom `Button` children inside a `src/ui/` compound primitive and overrides styles via `className`
- **THEN** nested `Text` inherits the container's semantic color via `TextClassContext`, `className` overrides merge cleanly via `cn()`, and no English or Russian copy is hardcoded inside the primitive

### Requirement: Semantic Status Badges and Compound Banners

`Badge` SHALL support Mitavel financial semantic variants (`positive`, `negative`, `warning`, `primary`, `secondary`, `default`), and `Banner` SHALL expose compound subcomponents (`Banner`, `BannerIcon`, `BannerContent`, `BannerTitle`, `BannerDescription`, `BannerAction`) sharing `variant` via context so `BannerIcon` renders a default tone-matched icon when `children` are omitted, enforcing non-color-only communication.

#### Scenario: Rendering a compound semantic banner with default icon and custom action

- **WHEN** a screen renders `<Banner variant="warning">` containing `<BannerIcon />`, `<BannerContent>` (`<BannerTitle>`, `<BannerDescription>`), and `<BannerAction>`
- **THEN** `BannerIcon` renders the tone-matched default icon from context, nested text inherits semantic styling, and custom action controls render in the action slot without monolithic `title`/`action` props

### Requirement: Responsive Compound Sheet Modal Built on Dialog Primitive

`SheetModal` SHALL expose compound subcomponents (`SheetModal`, `SheetModalTrigger`, `SheetModalClose`, `SheetModalContent`, `SheetModalHeader`, `SheetModalTitle`, `SheetModalDescription`, `SheetModalBody`, `SheetModalFooter`) presenting a centered dialog on Web `>= 1024px`, a bottom sheet on Web `< 1024px`, and a gesture-dismissible bottom sheet on Native, while routing dismissal through `onRequestClose` when provided and using `ScrollArea` for `SheetModalBody` scrolling.

#### Scenario: Adapting modal presentation across mobile and desktop viewports

- **WHEN** `SheetModal` is opened on Web `>= 1024px`, Web `< 1024px`, or Native iOS/Android
- **THEN** Web `>= 1024px` presents a centered dialog, Web `< 1024px` presents a bottom sheet, and Native presents a bottom sheet with header-drag dismissal and mobile keyboard handling while keeping `SheetModalHeader` and `SheetModalFooter` fixed and `SheetModalBody` scrollable via `ScrollArea`

#### Scenario: Scrolling short, overflowing, and nested content inside SheetModalBody on Web

- **WHEN** `SheetModal` renders short content (fitting within the viewport) or long overflowing content (including nested `Select` or `Textarea` controls) on Web
- **THEN** short content sizes naturally without collapsing or showing scrollbars, overflowing content scrolls inside `SheetModalBody` with contained overscroll so the underlying page does not scroll, keyboard focus and Tab navigation are not hijacked by the scroll viewport, and nested controls scroll without conflict or double scrollbars

#### Scenario: Intercepting backdrop, Escape, or Android hardware Back dismissal via onRequestClose

- **WHEN** the user presses `Escape`, taps the backdrop, or presses the Android hardware Back button while `SheetModal` is open and `onRequestClose` is provided
- **THEN** `SheetModal` intercepts dismissal and invokes `onRequestClose` without closing unconditionally or navigating the underlying route back, allowing parent forms to dismiss nested confirmations or guard unsaved edits

#### Scenario: Intercepting Native swipe-down dismissal via onRequestClose

- **WHEN** the user drags the Native `SheetModal` header downward past the dismiss threshold while `onRequestClose` is provided
- **THEN** `SheetModal` invokes `onRequestClose` once without double-triggering, visual flicker, or locking pointer interaction if a dirty-form confirmation keeps the sheet open

### Requirement: Platform-Adaptive Calendar Date Field Without Layout Shift

`CalendarDateField` SHALL expose compound subcomponents (`CalendarDateField`, `CalendarDateFieldTrigger`, `CalendarDateFieldValue`, `CalendarDateFieldContent`) with optional caller-supplied `title` and `todayLabel` props, emitting timezone-free `YYYY-MM-DD` dates within `[minDate, maxDate]` without shifting form layout: anchored popover on Web `>= 768px`, bottom sheet on Web `< 768px`, and nested bottom sheet on Native, with zero hardcoded locale text.

#### Scenario: Selecting a date inside an open modal form without layout shift

- **WHEN** a user opens `CalendarDateFieldTrigger` inside an already-open `SheetModal` on Web `>= 768px`, Web `< 768px`, or Native and selects a date within `[minDate, maxDate]`
- **THEN** the surrounding form layout and scroll position do not shift, `onChange` receives a timezone-free `YYYY-MM-DD` string, `CalendarDateFieldValue` displays the caller-formatted date, and only the date picker overlay closes while the parent `SheetModal` remains open

#### Scenario: Dismissing an open date picker overlay without closing the parent modal

- **WHEN** `CalendarDateField` is open inside `SheetModal` and the user presses `Escape` on Web, taps outside the overlay, or presses Android hardware Back on Native
- **THEN** only the date picker overlay closes, focus returns to the trigger on Web, and the parent `SheetModal` remains open with its form state preserved

#### Scenario: Jumping to today within bounds

- **WHEN** the user activates the optional caller-labeled `Today` action and today's calendar date falls within `[minDate, maxDate]`
- **THEN** `onChange` emits today's `YYYY-MM-DD` date and closes the picker when `closeOnSelect` is enabled (while the action is disabled or hidden when today is outside `[minDate, maxDate]`)

### Requirement: Platform-Adaptive Select Presentation

`Select` SHALL preserve a single compound API (`Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem`, `SelectGroup`, `SelectLabel`) with an optional caller-supplied `title` prop for sheet headers, presenting an anchored keyboard-navigable dropdown on Web and a scrollable bottom-sheet picker on Native that opens reliably over an already-open `SheetModal`.

#### Scenario: Selecting an option inside an open modal form on Web and Native

- **WHEN** a user opens `SelectTrigger` inside `SheetModal` and chooses an option on Web or Native
- **THEN** Web presents an anchored dropdown supporting keyboard navigation and `Escape` dismissal, Native presents a bottom-sheet picker with an optional caller-supplied title and scrollable option list, selecting an option updates `value` and closes only the picker, and the parent `SheetModal` stays open at its previous scroll position

#### Scenario: Dismissing Select on Native via Android Back or backdrop

- **WHEN** `Select` is open inside `SheetModal` on Native and the user taps the backdrop or presses Android hardware Back
- **THEN** only the `Select` picker closes without dismissing the parent `SheetModal` or navigating the underlying screen back

### Requirement: Platform-Adaptive Dialog and Confirmation Presentation

`Dialog` and `AlertDialog` SHALL present as centered dialogs on Web `>= 768px`, as compact bottom sheets on Web `< 768px`, and as compact bottom sheets on Native, supporting nested presentation over an already-open `SheetModal` without leaving underlying pointer or focus locks stuck after dismissal.

#### Scenario: Confirming or canceling a nested AlertDialog over SheetModal

- **WHEN** a user opens a nested `AlertDialog` (such as discard-changes or delete confirmation) inside an active `SheetModal` and either cancels (`Escape`, Cancel action, or Android Back) or confirms the action
- **THEN** canceling closes only the `AlertDialog` and restores interaction and Web focus cleanly to the parent `SheetModal`, and confirming executes the action and closes both layers cleanly without leaving Web pointer-events locked or Native touch input blocked

### Requirement: Nested Native Bottom Sheet Stacking and Dismissal Order

All Native bottom-sheet overlays (`SheetModal`, `CalendarDateField`, `Select`, `AlertDialog`) SHALL stack through the shared root portal host in deterministic layer order (`modal < select < popover < alert < toast`) without using competing native modal windows, and SHALL handle Android hardware Back dismissal in strict LIFO order.

#### Scenario: Stacking a picker sheet over a form modal on iOS and Android

- **WHEN** a user opens `CalendarDateField` or `Select` while `SheetModal` is already open on iOS or Android
- **THEN** the nested picker renders above the open `SheetModal`, all touches inside the picker body (such as selecting a calendar day, switching months/years, or scrolling options) respond immediately without gesture interception, and dismissing the picker returns interaction cleanly to the underlying `SheetModal`

### Requirement: iOS Numeric Keyboard Dismissal Accessory

Numeric text fields SHALL provide a localized keyboard dismissal toolbar on iOS so users on numeric keypads without a native return key can dismiss the keyboard in one tap, while rendering no redundant accessory bar on Web or Android.

#### Scenario: Dismissing a numeric keypad on iOS

- **WHEN** a user focuses a numeric `FormTextField` on iOS and taps the localized dismiss action in the keyboard accessory bar
- **THEN** the iOS numeric keyboard dismisses cleanly while keeping the entered value intact and leaving the enclosing modal open

### Requirement: Compound Filter Chips, Segmented Controls, Form Fields, and Inset Wells

The UI layer SHALL provide compound `FilterChips` (`FilterChips`, `FilterChipsItem`) and `SegmentedControl` (`SegmentedControl`, `SegmentedControlItem`) with guarded single selection, compound `FormField` (`FormField`, `FormFieldLabel`, `FormFieldControl`, `FormFieldDescription`, `FormFieldError`, `useFormField`) sharing accessible IDs and `invalid` via context, and `InsetWell`; `FilterChips` SHALL wrap on Web and scroll horizontally on Native.

#### Scenario: Composing rich children in FilterChips and SegmentedControl

- **WHEN** a consumer renders `<FilterChips>` or `<SegmentedControl>` with child items containing `Text`, icons, or `Badge` counts and taps an inactive item or re-taps the already-active item
- **THEN** selecting an inactive item updates `value` via `onValueChange`, re-tapping the active item is ignored so selection never becomes empty, each `FilterChipsItem` maintains an accessible hit target across iOS, Android, and Web, and Native `FilterChips` scrolls horizontally on a single row without clipping longer `ru` labels

#### Scenario: Wrapping FilterChips on Web without horizontal drag scrolling

- **WHEN** `<FilterChips>` is rendered on Web with multiple options or longer `ru` labels
- **THEN** items wrap cleanly across lines so desktop mouse users can see and click every option without horizontal drag scrolling

#### Scenario: Rendering contextual validation state in FormField

- **WHEN** `<FormField invalid={true}>` wraps `<FormFieldLabel>`, `<FormFieldControl>` (around a control such as `Input`, `Textarea`, `SelectTrigger`, or `CalendarDateFieldTrigger`), `<FormFieldDescription>`, and `<FormFieldError>` with a non-empty error message
- **THEN** `FormFieldContext` links accessible IDs (`aria-labelledby`, `aria-invalid`) onto the control via `FormFieldControl` / `useFormField()`, and `FormFieldError` renders the error text with `role="alert"` (rendering nothing when empty)

### Requirement: Compound Section Headers and Empty States

The UI layer SHALL provide compound `SectionHeader` (`SectionHeader`, `SectionHeaderContent`, `SectionHeaderTitle`, `SectionHeaderDescription`, `SectionHeaderAction`) and compound `EmptyState` (`EmptyState`, `EmptyStateIcon`, `EmptyStateTitle`, `EmptyStateDescription`, `EmptyStateActions`) following the shared composable primitive contract.

#### Scenario: Composing SectionHeader and EmptyState across screens

- **WHEN** a screen renders `<SectionHeader>` with a title and right-aligned action, or `<EmptyState>` with an icon emblem, title, description, and recovery action buttons
- **THEN** each slot merges caller `className` via `cn()`, adapts cleanly to mobile and desktop widths, and keeps longer `ru` labels from clipping action slots

### Requirement: Cross-Platform Toast Notifications (`sonner-native` + `sonner`)

The UI layer SHALL provide a unified cross-platform `toast` imperative API (`toast`, `toast.success`, `toast.info`, `toast.warning`, `toast.error`, `toast.loading`, `toast.dismiss`) and root `Toaster` component backed by `sonner-native` on iOS/Android (`src/ui/toast.tsx`) and `sonner` on Web (`src/ui/toast.web.tsx`), styled from `design/tokens.css` semantic variables with tone-matched icons, swipe-to-dismiss, multi-toast stacking, and zero React context provider overhead.

#### Scenario: Triggering and dismissing transient toast notifications across platforms

- **WHEN** a feature component, hook, or non-React module calls `toast.success(title, { description?, duration?, action? })` (or `toast`, `toast.info`, `toast.warning`, `toast.error`, `toast.loading`)
- **THEN** the root `Toaster` renders the notification above screen content and portals (respecting safe-area insets on mobile and top-right placement on desktop web) without triggering page re-renders, conveys status with both tone-matched icon and text (plus optional action), supports stacking and swipe-to-dismiss, and dismisses automatically after its configured duration or programmatically via `toast.dismiss(id?)`

### Requirement: Cross-Platform ScrollArea Primitive

The UI layer SHALL provide a cross-platform `ScrollArea` primitive (`src/ui/scroll-area`) backed by `ScrollView` on Native and an overlay scroll area on Web, exposing a shared cross-platform prop surface, web scroll options (`orientation`, `scrollbarType`), and an explicit `nativeProps` bag for native-only `ScrollView` props.

#### Scenario: Rendering ScrollArea on Native with default keyboard handling and nativeProps

- **WHEN** a component renders `<ScrollArea nativeProps={{ bounces: false }}>` on iOS or Android
- **THEN** `ScrollArea` renders a native `ScrollView`, defaults `keyboardShouldPersistTaps` to `"handled"` unless overridden in `nativeProps`, forwards all shared props and `nativeProps` to `ScrollView`, and ignores web-only options (`scrollbarType`) without importing web-only scroll dependencies

#### Scenario: Rendering ScrollArea on Web with overlay scrollbars and ignored nativeProps

- **WHEN** a component renders `<ScrollArea contentContainerClassName="gap-4" nativeProps={{ bounces: false, keyboardShouldPersistTaps: "always" }}>` on Web
- **THEN** `ScrollArea` renders an overlay scroll container that hides the native browser scrollbar, applies `contentContainerClassName` and `contentContainerStyle` to an inner content wrapper inside the viewport, strips `nativeProps` and content-container props from the outer DOM root so no React Native props leak into DOM attributes, and defaults to vertical scrolling with scroll-triggered indicator visibility

#### Scenario: Controlling scrollbar axes, visibility flags, and corner rendering on Web

- **WHEN** a consumer configures `ScrollArea` on Web with `orientation` (`"vertical"`, `"horizontal"`, or `"both"`), `horizontal={true}`, `showsVerticalScrollIndicator={false}`, or `showsHorizontalScrollIndicator={false}`
- **THEN** `ScrollArea` resolves active axes via `orientation ?? (horizontal ? "horizontal" : "vertical")` (with explicit `orientation` taking precedence over `horizontal`), omits any scrollbar whose corresponding `shows*ScrollIndicator` flag is `false`, and renders the scroll corner element only when both vertical and horizontal scrollbars are active

#### Scenario: Preserving flex growth and truncation in vertical mode without breaking horizontal scrolling

- **WHEN** `ScrollArea` renders flex-growing or truncating children in `"vertical"` orientation versus wide overflowing content in `"horizontal"` or `"both"` orientation on Web
- **THEN** vertical mode constrains content width to the viewport so flex growth and text truncation work without horizontal overflow, while `"horizontal"` and `"both"` modes preserve intrinsic content width for horizontal scrolling

### Requirement: Unified Web Fallback Scrollbar Coverage Without Double Scrollbars

Non-`ScrollArea` scrollable elements on Web (`Select`, `Popover`, `CalendarDateField`, `Textarea`, and future virtualized lists) SHALL use a customized thin dark-only web scrollbar skin (thin profile, transparent track, rounded themed thumb with hover state) derived from `design/tokens.css`, scoped to exclude `ScrollArea` viewports so overlay scroll areas never display double scrollbars.

#### Scenario: Rendering native-scrolled controls alongside ScrollArea on Web

- **WHEN** a screen or modal on Web renders native-scrolled controls (`Select`, `Popover`, `CalendarDateField`, or `Textarea`) together with `ScrollArea`
- **THEN** native-scrolled controls display the customized thin web scrollbar skin (transparent track and dark-themed rounded thumb with hover feedback across Chromium, Safari, and Firefox) rather than unstyled default browser scrollbars, and `ScrollArea` viewports keep their native browser scrollbar hidden so only the overlay scrollbar appears

### Requirement: Continuous Editor Interaction

Responsive editors SHALL keep the active editing session, unsaved values, field associations and actions usable through changes in available space. Dismissing an overlay SHALL return interaction to the appropriate level without silently discarding data.

#### Scenario: Resize during a partially completed form

- **WHEN** a user enters an incomplete localized decimal, expands additional fields and resizes between compact and desktop presentation
- **THEN** the same editor stays open with the entered text, selected options and expansion state preserved, and all fields and footer actions remain reachable

#### Scenario: Nested selection and guarded dismissal

- **WHEN** a user dismisses a date or option picker inside a scrolled editor and then cancels a discard confirmation
- **THEN** the original editor retains the form values and scroll position, keyboard focus returns to the invoking control on Web and the underlying route remains unchanged

#### Scenario: Completing a session

- **WHEN** a user closes an editor and the invoking control still exists
- **THEN** Web keyboard focus returns to that control and a subsequent new session opens with its own initial data

### Requirement: Perceivable Field States

Shared controls SHALL communicate their labels, current selections, expanded or checked states where applicable, keyboard focus and validation errors through accessible semantics and visible cues. Feedback SHALL remain usable with reduced motion.

#### Scenario: Invalid selected field

- **WHEN** an invalid control is focused while its selected option or direction remains active
- **THEN** both the selection and focus are identifiable and the associated localized error remains visible and available to assistive technology

#### Scenario: Reduced motion

- **WHEN** reduced motion is enabled and a user opens an editor, changes a selection or receives feedback
- **THEN** the resulting state is immediately perceivable without requiring a motion effect to complete
