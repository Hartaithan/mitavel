# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
