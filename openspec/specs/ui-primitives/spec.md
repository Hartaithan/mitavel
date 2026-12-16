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

`SheetModal` SHALL expose compound subcomponents (`SheetModal`, `SheetModalTrigger`, `SheetModalClose`, `SheetModalContent`, `SheetModalHeader`, `SheetModalTitle`, `SheetModalDescription`, `SheetModalBody`, `SheetModalFooter`) over RNR `Dialog`, presenting a bottom sheet on `< 1024px` and a centered dialog on `>= 1024px` while intercepting `onOpenChange(false)` through `onRequestClose` when provided.

#### Scenario: Adapting modal presentation across mobile and desktop viewports

- **WHEN** `SheetModal` is opened on a mobile viewport (`< 1024px`) versus a desktop viewport (`>= 1024px`)
- **THEN** `SheetModalContent` presents as a bottom sheet with mobile keyboard handling on mobile and as a centered dialog customizable via `className` on desktop, keeping `SheetModalHeader` and `SheetModalFooter` fixed while `SheetModalBody` scrolls

#### Scenario: Intercepting backdrop, Escape, or Android hardware Back dismissal via onRequestClose

- **WHEN** the user presses `Escape`, taps the backdrop, or presses the Android hardware Back button while `SheetModal` is open and `onRequestClose` is provided
- **THEN** `SheetModal` intercepts dismissal and invokes `onRequestClose` without closing unconditionally or navigating the underlying route back, allowing parent forms to dismiss nested confirmations or guard unsaved edits

### Requirement: Compound Inline Calendar Date Field for Modal Forms

`CalendarDateField` SHALL expose compound subcomponents (`CalendarDateField`, `CalendarDateFieldTrigger`, `CalendarDateFieldValue`, `CalendarDateFieldContent`) wrapping `Calendar` (`react-native-ui-datepicker`), expanding inline inside modal forms, emitting timezone-free ISO calendar dates (`YYYY-MM-DD`) within optional `minDate`/`maxDate` bounds, and accepting caller-supplied formatting and placeholders with zero hardcoded locale text.

#### Scenario: Selecting an ISO calendar date inline inside a modal

- **WHEN** a user toggles `CalendarDateFieldTrigger` inside `SheetModal` and selects a date within `[minDate, maxDate]` in `CalendarDateFieldContent`
- **THEN** `onChange` receives a timezone-free `YYYY-MM-DD` string, `CalendarDateFieldValue` displays the caller-formatted date (or placeholder), and the inline calendar stays within the modal layout without portal clipping

### Requirement: Compound Filter Chips, Segmented Controls, Form Fields, and Inset Wells

The UI layer SHALL provide compound `FilterChips` (`FilterChips`, `FilterChipsItem`) and `SegmentedControl` (`SegmentedControl`, `SegmentedControlItem`) built on `ToggleGroup` with guarded single selection, compound `FormField` (`FormField`, `FormFieldLabel`, `FormFieldControl`, `FormFieldDescription`, `FormFieldError`, `useFormField`) sharing accessible IDs and `invalid` via context, and `InsetWell` with `className` and padding customization.

#### Scenario: Composing rich children in FilterChips and SegmentedControl

- **WHEN** a consumer renders `<FilterChips>` or `<SegmentedControl>` with child items containing `Text`, icons, or `Badge` counts and taps an inactive item or re-taps the already-active item
- **THEN** selecting an inactive item updates `value` via `onValueChange`, re-tapping the active item is ignored so selection never becomes empty, each `FilterChipsItem` maintains a `>= 44px` hit target across iOS, Android, and Web, and `FilterChips` scrolls horizontally on a single row without clipping longer `ru` labels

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
