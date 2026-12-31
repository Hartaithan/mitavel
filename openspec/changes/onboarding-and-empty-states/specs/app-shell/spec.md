# Spec Delta

## ADDED Requirements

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
