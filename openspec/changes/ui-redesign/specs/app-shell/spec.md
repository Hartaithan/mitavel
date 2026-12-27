# Spec Delta

## MODIFIED Requirements

### Requirement: Responsive Navigation Chrome Adaptation

The navigation shell SHALL render compact bottom navigation on viewports narrower than the desktop threshold and a persistent left sidebar on desktop-width viewports, preserving the active destination across viewport transitions.

#### Scenario: Compact viewport renders bottom navigation

- **WHEN** the viewport width is below the desktop threshold
- **THEN** the navigation shell displays a bottom navigation bar containing all four destinations and hides the desktop sidebar

#### Scenario: Desktop viewport renders persistent left sidebar

- **WHEN** the viewport width meets or exceeds the desktop threshold
- **THEN** the navigation shell displays a persistent left sidebar containing the application identity and all four destinations, with the live forecast context in the destination header, while hiding the compact bottom navigation bar

#### Scenario: Resizing across the desktop threshold preserves the active route

- **WHEN** the viewport width crosses the desktop threshold while the user is viewing a primary destination such as Maturities
- **THEN** the navigation chrome switches between bottom bar and left sidebar without resetting the active destination or losing route state, including active filters, search text and open editor inputs

### Requirement: Localized Navigation and Shell Labels

All navigation labels, header context labels, initial destination placeholder copy, and not-found recovery copy SHALL resolve through the i18n translator (`en` default, `ru` supported) and update immediately when the active locale changes, accommodating longer Russian labels without clipping or overlapping interactive targets.

#### Scenario: Switching locale between English and Russian

- **WHEN** the active locale changes between `en` and `ru`
- **THEN** all navigation labels, screen titles, header context labels, and placeholder or recovery copy update immediately to the selected language

#### Scenario: Russian labels remain legible on compact and desktop viewports

- **WHEN** the active locale is `ru` on either a compact mobile viewport or a desktop viewport
- **THEN** every navigation label remains readable without overlapping adjacent items or truncating interactive controls

### Requirement: Shared Screen Container and Safe Content Clearance

All primary destination screens SHALL compose a shared screen container that renders a standalone localized title header without category kicker labels, supports optional subtitle, header action, and top banner slots, respects device safe-area insets, and provides clearance for navigation and focused controls on compact viewports.

#### Scenario: Scrolling content clears compact bottom navigation

- **WHEN** a user scrolls to the bottom of a destination screen on a compact viewport
- **THEN** the bottom-most content clears the compact bottom navigation bar and remains fully readable and interactive

#### Scenario: Future global banners plug into the screen container

- **WHEN** a screen passes a top banner element (such as a future working-draft bar) into the shared screen container
- **THEN** the banner renders directly below the screen title header without modifying navigation routes or duplicating screen chrome

#### Scenario: Focus reaches the last action on a compact screen

- **WHEN** a keyboard user moves focus to the last action with enlarged labels and compact navigation visible
- **THEN** the focused action can be seen and activated without being obscured by navigation or device insets

## REMOVED Requirements

### Requirement: Live Settings Summary in Desktop Sidebar

**Reason**: The desktop header now provides a common location for forecast context across destinations.

**Migration**: Move the existing live currency and manual FX values into the desktop header alongside the forecast start. Preserve saved preferences and remove duplicate sidebar announcements.

## ADDED Requirements

### Requirement: Live Forecast Context in Desktop Headers

Each primary destination SHALL expose the calculation anchor date, display currency and manual FX quote with localized labels in its desktop header, independently of portfolio content and projection readiness. Compact navigation SHALL keep all four destinations available without requiring this desktop context.

#### Scenario: Reading forecast context before the first instrument

- **WHEN** a user visits any of the four destinations at desktop width with an empty portfolio
- **THEN** the header presents the actual anchor date, display currency and manual rate with explicit base and quote currencies, even on a placeholder screen

#### Scenario: Updating forecast context

- **WHEN** the calculation anchor, locale, display currency or manual rate changes
- **THEN** the visible desktop header updates without a reload and the next destination shows the same current context without duplicate sidebar metadata
