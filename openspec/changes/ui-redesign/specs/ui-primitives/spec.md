# Spec Delta

## ADDED Requirements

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
