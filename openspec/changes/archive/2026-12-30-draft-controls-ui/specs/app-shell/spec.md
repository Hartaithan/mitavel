# Spec Delta

## MODIFIED Requirements

### Requirement: Shared Screen Container and Safe Content Clearance

All primary destination screens SHALL compose a shared screen container that renders a standalone localized title header without category kicker labels, supports optional subtitle, header action, and top banner slots, automatically surfaces the global working-draft bar directly below the screen title header on non-standalone screens when the working draft is dirty, respects device safe-area insets, and provides clearance for navigation and focused controls on compact viewports.

#### Scenario: Scrolling content clears compact bottom navigation

- **WHEN** a user scrolls to the bottom of a destination screen on a compact viewport
- **THEN** the bottom-most content clears the compact bottom navigation bar and remains fully readable and interactive

#### Scenario: Future global banners plug into the screen container

- **WHEN** a screen passes a top banner element into the shared screen container
- **THEN** the banner renders directly below the screen title header (and below the global working-draft bar when unsaved draft changes exist) without modifying navigation routes or duplicating screen chrome

#### Scenario: Global working-draft bar renders automatically on dirty primary screens

- **WHEN** `workingDraft` differs from `savedBaseline` on a primary destination screen (with or without an additional screen-level `banner` prop)
- **THEN** the shared screen container renders the global working-draft bar directly below the screen title header (and above any screen-level `banner` element) without modifying navigation routes or duplicating screen chrome, while standalone routes such as `+not-found` omit the working-draft bar

#### Scenario: Focus reaches the last action on a compact screen

- **WHEN** a keyboard user moves focus to the last action with enlarged labels and compact navigation visible
- **THEN** the focused action can be seen and activated without being obscured by navigation or device insets
