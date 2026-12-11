# app-shell Specification

## Purpose

Defines the responsive four-destination navigation shell, Expo Router route structure, shared screen container with safe-area and banner slots, live settings summary in the desktop sidebar, localized navigation chrome, and unknown-route recovery for Mitavel across iOS, Android, and Web.

## Requirements

### Requirement: Four Primary Navigation Destinations

The application SHALL expose exactly four primary destinations in a canonical order: Overview (`/`), Portfolio (`/portfolio`), Maturities (`/maturities`), and Settings (`/settings`), each backed by a dedicated route, distinct semantic icon, and localized label.

#### Scenario: Navigating across all four primary destinations

- **WHEN** a user selects Overview, Portfolio, Maturities, or Settings in the navigation shell
- **THEN** the application navigates to the corresponding route, displays that destination screen, and marks only the selected item as active

#### Scenario: Launching at the root path

- **WHEN** the application opens at `/`
- **THEN** the Overview destination is rendered and marked active in the navigation shell

### Requirement: Responsive Navigation Chrome Adaptation

The navigation shell SHALL render compact bottom navigation on viewports narrower than the desktop threshold and a persistent left sidebar on desktop-width viewports, preserving the active destination across viewport transitions.

#### Scenario: Compact viewport renders bottom navigation

- **WHEN** the viewport width is below the desktop threshold
- **THEN** the navigation shell displays a bottom navigation bar containing all four destinations and hides the desktop sidebar

#### Scenario: Desktop viewport renders persistent left sidebar

- **WHEN** the viewport width meets or exceeds the desktop threshold
- **THEN** the navigation shell displays a persistent left sidebar containing the application identity, all four destinations, and the settings summary footer, while hiding the compact bottom navigation bar

#### Scenario: Resizing across the desktop threshold preserves the active route

- **WHEN** the viewport width crosses the desktop threshold while the user is viewing a primary destination such as Maturities
- **THEN** the navigation chrome switches between bottom bar and left sidebar without resetting the active destination or losing route state

### Requirement: Localized Navigation and Shell Labels

All navigation labels, sidebar metadata labels, initial destination placeholder copy, and not-found recovery copy SHALL resolve through the i18n translator (`en` default, `ru` supported) and update immediately when the active locale changes, accommodating longer Russian labels without clipping or overlapping interactive targets.

#### Scenario: Switching locale between English and Russian

- **WHEN** the active locale changes between `en` and `ru`
- **THEN** all navigation labels, screen titles, sidebar metadata labels, and placeholder or recovery copy update immediately to the selected language

#### Scenario: Russian labels remain legible on compact and desktop viewports

- **WHEN** the active locale is `ru` on either a compact mobile viewport or a desktop viewport
- **THEN** every navigation label remains readable without overlapping adjacent items or truncating interactive controls

### Requirement: Live Settings Summary in Desktop Sidebar

The desktop sidebar footer SHALL display the active display currency and manual FX rate from the settings store without embedding hardcoded portfolio figures or requiring the simulation engine.

#### Scenario: Desktop sidebar reflects live currency and FX updates

- **WHEN** the display currency or manual FX rate changes in the settings store while on a desktop viewport
- **THEN** the desktop sidebar footer immediately reflects the updated display currency and manual FX rate

### Requirement: Shared Screen Container and Safe Content Clearance

All primary destination screens SHALL compose a shared screen container that renders a standalone localized title header without category kicker labels, supports optional subtitle, header action, and top banner slots, respects device safe-area insets, and provides bottom scroll clearance on compact viewports.

#### Scenario: Scrolling content clears compact bottom navigation

- **WHEN** a user scrolls to the bottom of a destination screen on a compact viewport
- **THEN** the bottom-most content clears the compact bottom navigation bar and remains fully readable and interactive

#### Scenario: Future global banners plug into the screen container

- **WHEN** a screen passes a top banner element (such as a future working-draft bar) into the shared screen container
- **THEN** the banner renders directly below the screen title header without modifying navigation routes or duplicating screen chrome

### Requirement: Unknown Route Recovery

Navigating to an unmatched route SHALL display a localized not-found recovery screen with a direct action to return to Overview (`/`).

#### Scenario: Visiting an unknown URL offers recovery to Overview

- **WHEN** a user navigates to an unmatched route path
- **THEN** the application renders a localized not-found screen and activating the recovery action navigates back to `/`

### Requirement: Accessibility and Interactive Target Invariants

Every navigation item and recovery action SHALL expose appropriate accessibility roles, selected states, keyboard focusability on web, and touch-friendly hit targets, while decorative ambient layers remain non-interactive.

#### Scenario: Screen reader and keyboard navigation across primary destinations

- **WHEN** an assistive technology or keyboard user focuses and activates navigation items
- **THEN** each item announces its localized label, tab/navigation role, and active selection state, and decorative background layers do not intercept pointer or focus events
