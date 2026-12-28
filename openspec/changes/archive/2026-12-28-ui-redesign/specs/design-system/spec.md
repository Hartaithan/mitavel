# Spec Delta

## MODIFIED Requirements

### Requirement: Cross-Platform Inter Font Loading and Non-Blocking Startup

The application SHALL bundle and load the four required `Inter` font weights (Regular, Medium, SemiBold, Bold) and `Space Grotesk` Bold locally, keep the splash screen visible until font loading settles, and hide the splash screen cleanly on both load completion and font-loading error without blocking application rendering.

#### Scenario: Successful font loading on startup

- **WHEN** the application initializes on iOS, Android, or Web and all five bundled faces finish loading without a network connection
- **THEN** the splash screen hides and the root layout renders the application using Inter for interface text and Space Grotesk Bold for prominent financial figures and numeric entry

#### Scenario: Font loading failure on startup

- **WHEN** any required font fails to load during application startup
- **THEN** the splash screen still hides and the application renders with available local or system fonts and all destinations accessible

#### Scenario: Mixed script financial values

- **WHEN** a user reads or edits a large signed decimal amount in either supported locale with increased text size or a missing glyph in the figure font
- **THEN** the complete amount, decimal separator, sign and currency remain legible and the user can reach every digit in the input without losing its value
