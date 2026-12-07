# Spec Delta

## Purpose

Establishes the cross-platform UI runtime foundation for Mitavel across iOS, Android, and client-side Web: dark-only theming, single-page web bundling, utility styling compilation, accessible UI primitives with portal support, vector charting readiness, and calendar date picking.

## ADDED Requirements

### Requirement: Client-Side SPA Web Output

The application configuration SHALL emit a client-side single-page web bundle (`web.output: "single"`) rather than server-rendered or statically pre-rendered HTML routes.

#### Scenario: Exporting the web bundle

- **WHEN** the web production bundle is exported via Expo
- **THEN** the output is generated as a client-side single-page application without server-side rendering or hydration mismatches

### Requirement: Dark-Only Runtime Theme Invariant

The application MUST enforce a permanent dark theme across native and web platforms regardless of device or browser appearance settings, with no light mode or theme switcher exposed.

#### Scenario: Host operating system uses light appearance

- **WHEN** the application starts on a device or browser configured with a light system appearance
- **THEN** the application remains locked in dark mode with adaptive system theme tracking disabled, dark navigation chrome, and light status-bar content

#### Scenario: Attempting to switch themes in UI

- **WHEN** a user inspects the rendered application interface
- **THEN** no light-mode toggle or theme switcher control is present

### Requirement: Uniwind Cross-Platform Styling Pipeline

The bundler and TypeScript configuration SHALL compile utility styling classes from `src/global.css` for both native and web targets while keeping static lint and type checks passing.

#### Scenario: Static checks pass with generated styling types

- **WHEN** `npm run check` is executed on the codebase
- **THEN** ESLint and strict TypeScript type checking complete with zero errors

#### Scenario: Utility classes apply across targets

- **WHEN** components using utility `className` props are rendered on native and web
- **THEN** the styling pipeline resolves the dark-theme tokens and utility classes without runtime styling errors

### Requirement: React Native Reusables Primitives and Portal Host

The UI layer SHALL provide React Native Reusables configuration, class-composition utilities, baseline primitives (`Text`, `Button`, `Input`, and `Popover`), and a root `PortalHost` mounted at the top level of the application layout.

#### Scenario: Root portal host availability

- **WHEN** the root layout renders any route inside `src/app/`
- **THEN** a `PortalHost` is mounted as the last child of the root provider tree so overlay primitives can portal above screen content

#### Scenario: Baseline primitive composition

- **WHEN** `Text` or `Button` primitives are rendered with custom `className` overrides
- **THEN** classes are merged deterministically and the primitives conform to the repository lint rules

### Requirement: Cross-Platform SVG and D3 Charting Readiness

The application SHALL include vector charting capabilities backed by `react-native-svg`, `d3-scale`, and `d3-shape` that execute identically on iOS, Android, and Web without Skia or WASM dependencies.

#### Scenario: Rendering a D3-computed SVG path

- **WHEN** numeric series data is mapped through `d3-scale` and `d3-shape` into an SVG path string and passed to `react-native-svg`
- **THEN** the chart renders the vector path cleanly on native and web targets without runtime errors

### Requirement: Cross-Platform Calendar Date Picker Integration

The application SHALL provide reusable dark-styled `Calendar` and `DatePicker` UI primitives backed by `react-native-ui-datepicker` and `Popover`, accepting customization props and returning selected calendar dates as timezone-free ISO `YYYY-MM-DD` strings.

#### Scenario: Selecting a calendar date

- **WHEN** a user selects a date in `Calendar` or `DatePicker` on native or web
- **THEN** the selected value is converted to and displayed as an ISO `YYYY-MM-DD` calendar date string without local timezone day shifts, and `DatePicker` closes its popover when configured to close on select

### Requirement: Cross-Platform Stack Verification Surface

The entry route SHALL temporarily host a responsive dark-only verification surface exercising the UI primitives, SVG+D3 chart rendering, and interactive date picker so the integrated stack can be verified on Native and Web.

#### Scenario: Opening the entry route on native or web

- **WHEN** a user opens the root route on a mobile viewport or desktop web browser
- **THEN** the verification surface renders all stack layers cleanly within an adaptive container without layout clipping or console errors
