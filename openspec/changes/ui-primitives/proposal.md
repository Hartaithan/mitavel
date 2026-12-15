# Proposal

## Why

All four MVP screens (`Overview`, `Portfolio`, `Maturities`, `Settings`) share the same foundational dark-only UI patterns defined in `design/DESIGN.md` and `design/mockups/`: cards and recessed inset wells, semantic status badges, switches, collapsible sections, selects, radio groups, progress bars, responsive dialogs/sheets, alert confirmations, segmented/chip selectors, inline calendar date fields, banners, and labeled form fields. Installing the standard `@rn-primitives/*` components via `@react-native-reusables/cli` and adding thin Mitavel-specific wrappers in `src/ui/` up front avoids reinventing accessibility/cross-platform behavior and keeps `portfolio-instruments-ui` and every subsequent Phase 3-5 slice lean and consistent.

## What Changes

- Install core React Native Reusables (`@react-native-reusables/cli`) components backed by `@rn-primitives/*` into `src/ui/`:
  - `card`, `badge`, `switch`, `label`, `separator`, `collapsible`, `dialog`, `alert-dialog`, `select`, `toggle-group`, `progress`, `radio-group`, `textarea`
- Install `@rn-primitives/toast` and implement compound `src/ui/toast.tsx` (`Toast`, `ToastIcon`, `ToastTitle`, `ToastDescription`, `ToastAction`, `ToastClose`) paired with a lightweight app-level `ToastProvider` / `useToast()` mounted in `src/providers/root.tsx`.
- Extend `src/ui/badge.tsx` with Mitavel financial semantic variants (`positive`, `negative`, `warning`) mapped to `design/tokens.css` variables.
- Add thin, composable (compound, shadcn/RNR-style) Mitavel UI primitives in `src/ui/` built over RNR primitives and `design/DESIGN.md` tokens, with `TextClassContext`, `cn()` `className` overrides, native prop/`ref` forwarding, and zero hardcoded locale strings:
  - `src/ui/inset-well.tsx` - recessed KPI/plot/summary container (`bg-surface-inset`, `rounded-[14px]`).
  - `src/ui/section-header.tsx` - compound section header (`SectionHeader`, `SectionHeaderContent`, `SectionHeaderTitle`, `SectionHeaderDescription`, `SectionHeaderAction`).
  - `src/ui/empty-state.tsx` - compound empty-state container (`EmptyState`, `EmptyStateIcon`, `EmptyStateTitle`, `EmptyStateDescription`, `EmptyStateActions`).
  - `src/ui/banner.tsx` - compound non-color-only semantic banner (`Banner`, `BannerIcon`, `BannerContent`, `BannerTitle`, `BannerDescription`, `BannerAction`) with `variant` context (`info`, `positive`, `warning`, `negative`).
  - `src/ui/form-field.tsx` - compound accessible field wrapper (`FormField`, `FormFieldLabel`, `FormFieldControl`, `FormFieldDescription`, `FormFieldError`, `useFormField`) sharing generated IDs and `invalid` state via context.
  - `src/ui/filter-chips.tsx` - compound single-row horizontally scrollable inverse-white pill bar (`FilterChips`, `FilterChipsItem`) built on RNR `ToggleGroup` with guarded single selection.
  - `src/ui/segmented-control.tsx` - compound inset segmented selector (`SegmentedControl`, `SegmentedControlItem`) built on RNR `ToggleGroup` with guarded single selection.
  - `src/ui/sheet-modal.tsx` - compound responsive modal (`SheetModal`, `SheetModalTrigger`, `SheetModalClose`, `SheetModalContent`, `SheetModalHeader`, `SheetModalTitle`, `SheetModalDescription`, `SheetModalBody`, `SheetModalFooter`) built on RNR `Dialog` with `onRequestClose` interception.
  - `src/ui/calendar-date-field.tsx` - compound inline calendar date field (`CalendarDateField`, `CalendarDateFieldTrigger`, `CalendarDateFieldValue`, `CalendarDateFieldContent`) wrapping `src/ui/calendar.tsx` (`react-native-ui-datepicker`) for ergonomic modal use without hardcoded text.
- **Explicitly Out of Scope**:
  - Feature-specific screens, domain hooks, or store mutations (`portfolio-instruments-ui`, `cash-flows-ui`, `draft-controls-ui`, `onboarding-and-empty-states`, `projection-dashboard`, `maturity-planning-ui`, `app-settings-and-backup`).
  - SVG charts or sparklines (handled in their respective feature slices).
  - Light theme or theme switching (dark-only MVP).

## Capabilities

### New Capabilities

- `ui-primitives`: Shared cross-platform (`iOS`, `Android`, `Web`) UI primitive library in `src/ui/` combining `@rn-primitives/*`-backed React Native Reusables components with Mitavel compound wrappers (`SheetModal`, `CalendarDateField`, `Banner`, `FormField`, `InsetWell`, `SectionHeader`, `EmptyState`, `FilterChips`, `SegmentedControl`, `Toast` + `ToastProvider`, semantic `Badge`).

### Modified Capabilities

<!-- None - existing ui-stack and design-system requirements remain unchanged. -->

## Impact

- **Dependencies (`package.json`)**: Adds `@rn-primitives/*` packages required by the installed RNR components (`switch`, `label`, `separator`, `collapsible`, `dialog`, `alert-dialog`, `select`, `toggle-group`, `progress`, `radio-group`, `toast`).
- **UI Layer, App Config & Providers (`src/ui/`, `src/providers/`, `src/app/_layout.tsx`, `app.json`)**: Adds CLI-installed RNR components, Mitavel compound primitives under `src/ui/`, configures Android `softwareKeyboardLayoutMode: "resize"` in `app.json`, mounts `ToastProvider` in `src/providers/root.tsx`, and mounts `ToastViewport` after `<PortalHost />` in `src/app/_layout.tsx`.
- **Downstream Changes**: Simplifies `portfolio-instruments-ui` (and all subsequent Phase 3-5 changes) by replacing ad-hoc modal/date/select/badge implementations with shared `src/ui/*` imports.
