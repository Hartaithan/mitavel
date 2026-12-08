# testing Specification

## Purpose

Establishes the automated unit and cross-feature integration testing infrastructure for Mitavel so pure TypeScript domain logic, Zustand store modules, i18n utilities, and platform-specific modules can be verified deterministically without starting a runtime.

## Requirements

### Requirement: Jest and jest-expo Test Runner Configuration

The repository SHALL provide a `jest` test runner configured with the `jest-expo` preset capable of executing pure TypeScript modules, `react-native` / Expo modules, and platform-suffixed modules (`.native.ts`, `.web.ts`) without a running dev server or database.

#### Scenario: Running tests against TypeScript and React Native utilities

- **WHEN** the test runner executes a unit test importing pure TypeScript helpers and `StyleSheet` from `react-native`
- **THEN** the suite compiles, runs without a live Expo runtime, and reports pass/fail results deterministically

#### Scenario: Resolving platform-specific modules

- **WHEN** a test imports a module that provides `.native.ts` or `.web.ts` platform variants
- **THEN** the `jest-expo` resolver resolves the target platform variant without manual per-test module mapping

### Requirement: Co-located Unit and Cross-Feature Integration Test Discovery

The test runner SHALL discover test files matching `*.test.ts` and `*.test.tsx` under both `src/` and `tests/` while excluding non-test support files under `tests/` (such as `tests/setup.ts` and future test helpers, fixtures, or mocks) from execution as test suites.

#### Scenario: Discovering co-located and integration test suites

- **WHEN** test discovery runs across the repository
- **THEN** files matching `src/**/*.test.{ts,tsx}` and `tests/**/*.test.{ts,tsx}` are executed as test suites, and `tests/setup.ts` and other non-test support files under `tests/` are not treated as test suites

### Requirement: Repository Path Alias Resolution in Tests

The test runner SHALL resolve the `@/assets/*` and `@/*` path aliases consistently with `tsconfig.json`, matching `@/assets/*` before `@/*`.

#### Scenario: Importing source and asset modules via path aliases

- **WHEN** a test file imports a module via `@/utils/styles` or an asset via `@/assets/...`
- **THEN** the test runner resolves `@/assets/...` to `./assets/...` and `@/...` to `./src/...` without relative-path workarounds

### Requirement: Test Scripts and Static Check Separation

`package.json` SHALL expose `test`, `test:watch`, and `test:coverage` scripts while keeping `check` dedicated to static lint and type verification (`npm run lint && npm run types`), and generated `coverage/` output SHALL be ignored by Git, ESLint, and Prettier.

#### Scenario: Executing single-run and coverage test scripts

- **WHEN** `npm test` or `npm run test:coverage` is executed
- **THEN** `npm test` runs the full suite once and exits with the test status code, and `npm run test:coverage` writes coverage reports for `src/` into `coverage/`

#### Scenario: Running static checks after coverage generation

- **WHEN** `npm run check` is executed after `npm run test:coverage` has generated `coverage/`
- **THEN** ESLint ignores `coverage/` and `npm run check` passes without lint, formatting, or type errors

### Requirement: Shared Test Setup and Mock Isolation

The repository SHALL provide a shared `tests/setup.ts` setup file wired via `setupFilesAfterEnv` with automatic mock cleanup and restoration between tests, and all test files and configuration MUST satisfy `npm run check`.

#### Scenario: Isolating mocks across test cases

- **WHEN** a test spies on or mocks a module or method
- **THEN** mocks are cleared and restored automatically after each test so subsequent tests observe clean state

#### Scenario: Validating test files against repository lint and type rules

- **WHEN** `npm run check` is executed with `jest.config.js`, `tests/setup.ts`, and `src/utils/styles.test.ts` present
- **THEN** ESLint (including arrow-function rules) and strict TypeScript checks pass with zero errors
