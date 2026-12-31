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

### Requirement: Live Forecast Context in Desktop Headers

Each primary destination SHALL expose the calculation anchor date, display currency and manual FX quote with localized labels in its desktop header, independently of portfolio content and projection readiness. Compact navigation SHALL keep all four destinations available without requiring this desktop context.

#### Scenario: Reading forecast context before the first instrument

- **WHEN** a user visits any of the four destinations at desktop width with an empty portfolio
- **THEN** the header presents the actual anchor date, display currency and manual rate with explicit base and quote currencies, even on a placeholder screen

#### Scenario: Updating forecast context

- **WHEN** the calculation anchor, locale, display currency or manual rate changes
- **THEN** the visible desktop header updates without a reload and the next destination shows the same current context without duplicate sidebar metadata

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

### Requirement: Root Error Boundary Recovery

The application SHALL export a custom root Expo Router `ErrorBoundary` that catches unhandled rendering errors, displays a self-contained localized recovery screen reassuring the user that local device data is preserved without exposing raw stack traces in production builds, and provides a `Try again` action invoking the Expo Router `retry` callback.

#### Scenario: Displaying localized recovery UI on an unhandled render error

- **WHEN** a route or component throws an unhandled rendering error caught by the root `ErrorBoundary`
- **THEN** the application renders a localized error-recovery view with alert semantics (`role="alert"`), a calm title and explanation, and an interactive `Try again` button without requiring parent navigation or query providers

#### Scenario: Retrying after a caught render error

- **WHEN** the user activates `Try again` on the root error-boundary screen
- **THEN** the Expo Router `retry` callback is invoked to re-mount the failed route tree, and any rejected retry promise is handled without throwing an unhandled rejection

#### Scenario: Rendering the root error boundary in Russian

- **WHEN** the active locale is `ru` and the root `ErrorBoundary` catches a render error
- **THEN** the error title, explanation, and `Try again` action label render in Russian
