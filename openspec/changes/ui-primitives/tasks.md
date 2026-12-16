# Tasks

## 1. Install Core RNR Primitives

- [x] 1.1 Install RNR primitives (`card`, `badge`, `switch`, `label`, `separator`, `collapsible`, `dialog`, `alert-dialog`, `select`, `toggle-group`, `progress`, `radio-group`, `textarea`) via `@react-native-reusables/cli` into `src/ui/` without modifying existing `src/ui/{text,button,input,popover,calendar,date-picker}.tsx`, and verify with `npm run check`
- [x] 1.2 Extend `src/ui/badge.tsx` with Mitavel financial semantic variants (`positive`, `negative`, `warning`) and matching `badgeTextVariants` aligned with `design/tokens.css` and `design/DESIGN.md`, and verify with `npm run check`

## 2. Compound Surface, Feedback, and Form Primitives

- [x] 2.1 Implement `src/ui/inset-well.tsx` (with CVA `padding` variants), compound `src/ui/section-header.tsx` (`SectionHeader`, `SectionHeaderContent`, `SectionHeaderTitle`, `SectionHeaderDescription`, `SectionHeaderAction`), compound `src/ui/empty-state.tsx` (`EmptyState`, `EmptyStateIcon`, `EmptyStateTitle`, `EmptyStateDescription`, `EmptyStateActions`), compound `src/ui/banner.tsx` (`Banner`, `BannerIcon` with tone-default icon, `BannerContent`, `BannerTitle`, `BannerDescription`, `BannerAction` + `TextClassContext`), and compound `src/ui/form-field.tsx` (`FormField`, `FormFieldLabel`, `FormFieldControl` via `@rn-primitives/slot`, `FormFieldDescription`, `FormFieldError`, `useFormField()` sharing `labelId`/`descriptionId`/`errorId`/`invalid` context) with `cn()`, native prop/`ref` forwarding, and zero hardcoded locale strings, and verify with `npm run check`
- [x] 2.2 Implement compound `src/ui/filter-chips.tsx` (`FilterChips`, `FilterChipsItem` using `min-h-11` outer hit target + centered `h-8` visual pill for cross-platform iOS/Android/Web compliance) and `src/ui/segmented-control.tsx` (`SegmentedControl`, `SegmentedControlItem`) over RNR `ToggleGroup` with `TextClassContext`, `cn()`, and a pure single-selection guard helper (`src/utils/toggle-selection.ts` + co-located `toggle-selection.test.ts`), and verify with `npm run check` and `npm test -- src/utils/toggle-selection.test.ts`

## 3. Compound Sheet Modal and Inline Calendar Date Field

- [x] 3.1 Configure `android.softwareKeyboardLayoutMode: "resize"` in `app.json` and implement compound `src/ui/sheet-modal.tsx` (`SheetModal`, `SheetModalTrigger`, `SheetModalClose` `>= 44x44px`, `SheetModalContent` with `flex-col overflow-hidden`, `SheetModalHeader`, `SheetModalTitle`, `SheetModalDescription`, `SheetModalBody` with `min-h-0 flex-shrink` `ScrollView`, `SheetModalFooter`) built on RNR `Dialog` (`< 1024px` bottom sheet with iOS-only `KeyboardAvoidingView` and `useSafeAreaInsets().bottom` clearance, `>= 1024px` centered dialog, explicit `onOpenChange(false)` interception via `onRequestClose`, Android `BackHandler` hardware Back interception, and `SelectContent` `z-[60]` compatibility above `Dialog` `z-50`), and verify with `npm run check`
- [x] 3.2 Implement compound `src/ui/calendar-date-field.tsx` (`CalendarDateField` with `closeOnSelect = true` default, `CalendarDateFieldTrigger` `min-h-[44px]`, `CalendarDateFieldValue`, `CalendarDateFieldContent`) wrapping `src/ui/calendar.tsx` (`react-native-ui-datepicker`) with icon+chevron trigger (zero hardcoded locale text), caller-supplied `formatDate`/`placeholder`, `minDate`/`maxDate` bounds, and a pure timezone-free `YYYY-MM-DD` date normalization helper with co-located unit test, and verify with `npm run check` and `npm test`

## 4. Cross-Platform Toast Notifications (`sonner-native` + `sonner`)

- [x] 4.1 Install `sonner-native` and `sonner`, implement platform-split toast facade (`src/ui/toast-shared.tsx`, `src/ui/toast.tsx` over `sonner-native` with `useThemeColor` tokens, `src/ui/toast.web.tsx` over `sonner` with `design/tokens.css` variables and `useViewportLayout().isDesktop`), mount `<Toaster />` after `<PortalHost />` in `src/app/_layout.tsx`, and verify with `npm run check` and `npm test`
