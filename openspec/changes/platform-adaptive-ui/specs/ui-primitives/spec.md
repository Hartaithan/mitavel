# ui-primitives Delta Specification

## REMOVED Requirements

### Requirement: Compound Inline Calendar Date Field for Modal Forms

**Reason**: Expanding a full calendar inline inside modal forms causes severe vertical layout shifts, displaces surrounding form fields, and breaks modal scroll continuity across Web and Native.
**Migration**: Replaced by `Platform-Adaptive Calendar Date Field Without Layout Shift`, which preserves the compound `CalendarDateField` API while presenting an anchored popover on Web `>= 768px`, a bottom sheet on Web `< 768px`, and a nested bottom sheet on Native.

## MODIFIED Requirements

### Requirement: Responsive Compound Sheet Modal Built on Dialog Primitive

`SheetModal` SHALL expose compound subcomponents (`SheetModal`, `SheetModalTrigger`, `SheetModalClose`, `SheetModalContent`, `SheetModalHeader`, `SheetModalTitle`, `SheetModalDescription`, `SheetModalBody`, `SheetModalFooter`) presenting a centered dialog on Web `>= 1024px`, a bottom sheet on Web `< 1024px`, and a gesture-dismissible bottom sheet on Native, while routing dismissal through `onRequestClose` when provided.

#### Scenario: Adapting modal presentation across mobile and desktop viewports

- **WHEN** `SheetModal` is opened on Web `>= 1024px`, Web `< 1024px`, or Native iOS/Android
- **THEN** Web `>= 1024px` presents a centered dialog, Web `< 1024px` presents a bottom sheet, and Native presents a bottom sheet with header-drag dismissal and mobile keyboard handling while keeping `SheetModalHeader` and `SheetModalFooter` fixed and `SheetModalBody` scrollable

#### Scenario: Intercepting backdrop, Escape, or Android hardware Back dismissal via onRequestClose

- **WHEN** the user presses `Escape`, taps the backdrop, or presses the Android hardware Back button while `SheetModal` is open and `onRequestClose` is provided
- **THEN** `SheetModal` intercepts dismissal and invokes `onRequestClose` without closing unconditionally or navigating the underlying route back, allowing parent forms to dismiss nested confirmations or guard unsaved edits

#### Scenario: Intercepting Native swipe-down dismissal via onRequestClose

- **WHEN** the user drags the Native `SheetModal` header downward past the dismiss threshold while `onRequestClose` is provided
- **THEN** `SheetModal` invokes `onRequestClose` once without double-triggering, visual flicker, or locking pointer interaction if a dirty-form confirmation keeps the sheet open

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

## ADDED Requirements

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
