# Proposal

## Why

Phase 1 item 1 (`setup-ui-stack`) established the cross-platform Expo UI foundation, but the repository still has no automated test runner, shared test setup, or test scripts. Upcoming Phase 1 and Phase 2 slices (`i18n-and-currency`, `core-accrual-engine`, `rollovers-and-cashflows-engine`, and `portfolio-store-and-draft-state`) require deterministic unit and cross-feature integration tests across both pure TypeScript modules and React Native / Expo platform-specific modules (`.native.ts` / `.web.ts`), which `jest` paired with `jest-expo` supports out of the box.

## What Changes

- Install `jest-expo`, `jest`, and `@types/jest` as `devDependencies` via `npx expo install` so versions match Expo SDK 58.
- Create `jest.config.js` configured with the `jest-expo` preset, test discovery for `src/**/*.test.{ts,tsx}` and `tests/**/*.test.{ts,tsx}`, path alias mapping (`@/assets/*` and `@/*`), `setupFilesAfterEnv: ["<rootDir>/tests/setup.ts"]`, `clearMocks: true`, and coverage collection under `src/`.
- Configure `"types": ["jest"]` in `tsconfig.json` so TypeScript 6 resolves `@types/jest` globals.
- Add `test`, `test:watch`, and `test:coverage` scripts to `package.json` while keeping `check` as `npm run lint && npm run types`.
- Ignore `coverage/` in `.gitignore`, `.prettierignore`, and `eslint.config.js` (`globalIgnores`).
- Create `tests/setup.ts` for shared Jest lifecycle setup (subdirectories such as `tests/fixtures/`, `tests/mocks/`, and `tests/integration/` are created only when actual test files need them in later phases).
- Add a baseline co-located unit test `src/utils/styles.test.ts` covering `cn`, `mergeClassNames`, and `mergeStyles`.

## Capabilities

### New Capabilities

- `testing`: Automated unit and cross-feature integration test runner (`jest` + `jest-expo`), repository path alias resolution, shared `tests/setup.ts` setup, coverage reporting, and npm test scripts.

### Modified Capabilities

<!-- None. Existing specs cover only ui-stack. -->

## Impact

- **Dependencies**: Adds `jest-expo`, `jest`, and `@types/jest` to `devDependencies` in `package.json`.
- **Configuration**: Creates `jest.config.js`; updates `package.json`, `tsconfig.json`, `.gitignore`, `.prettierignore`, and `eslint.config.js`.
- **Tests & Source**: Creates `tests/setup.ts` and `src/utils/styles.test.ts`.

## Out of Scope

- React Native UI component and hook rendering tests (`@testing-library/react-native`).
- End-to-end testing frameworks (Detox, Maestro, Playwright).
- Running tests inside `npm run check` (kept separate as `test`, `test:watch`, and `test:coverage`).
- Canonical anonymized portfolio fixture data and simulation engine types (Phase 2 `core-accrual-engine` and `rollovers-and-cashflows-engine`).
- Performance benchmark suites (Phase 2 and Phase 5).
- Design system, mockups, i18n/currency, and app shell (other Phase 1 items).
