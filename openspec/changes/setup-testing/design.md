# Design

## Context

Mitavel runs on Expo SDK 58 (`expo ~58.1.1`, `babel-preset-expo 58.0.28` targeting Jest 30), React `19.3.0`, React Native `0.88.1`, and strict TypeScript `~6.0.3` (`tsconfig.json` extends `expo/tsconfig.base.json`, which already excludes `jest.config.js` and configures `@/*` -> `./src/*` and `@/assets/*` -> `./assets/*`). `eslint.config.js` uses ESLint 9 flat config (`eslint-config-expo/flat`) with `func-style: ["error", "expression"]`, `no-restricted-syntax` disallowing `FunctionDeclaration` and `FunctionExpression` (arrow functions only), and `no-undef` enabled for `.js` files while disabled for `.ts`/`.tsx`. `src/utils/styles.ts` already mixes pure TypeScript (`cn` from `"cn"`, which ships dual CJS/ESM exports) with `StyleSheet` from `"react-native"`. See [proposal.md](./proposal.md) for motivation and [specs/testing/spec.md](./specs/testing/spec.md) for observable requirements.

## Goals / Non-Goals

**Goals:**

- Set up Expo's official `jest` + `jest-expo` test runner so both pure TypeScript modules and React Native / Expo modules (including `.native.ts` / `.web.ts` storage adapters) can be unit- and integration-tested without a running runtime.
- Establish the shared `tests/setup.ts` lifecycle hook alongside `src/**/*.test.{ts,tsx}` and `tests/**/*.test.{ts,tsx}` test discovery.
- Keep `npm run check` fast and strictly static (`npm run lint && npm run types`), exposing `test`, `test:watch`, and `test:coverage` as separate npm scripts.
- Ensure all test configuration, setup, and test files pass `npm run check` without loosening repository ESLint rules.

**Non-Goals:**

- Configuring `@testing-library/react-native` or component rendering tests (deferred until UI component testing is needed).
- Setting up E2E runners (Detox, Maestro, Playwright).
- Adding simulation engine domain fixtures or performance benchmarks (deferred to Phase 2).
- Modifying `src/features/simulation-engine/` boundaries - the simulation engine remains strictly pure TypeScript with zero React, Expo, or storage imports.

## Decisions

### 1. Test Runner Selection (`jest` + `jest-expo`)

- **Decision**: Install `jest-expo`, `jest`, and `@types/jest` as `devDependencies` using `npx expo install -- --save-dev jest-expo jest @types/jest`.
- **Rationale**: `jest-expo` is the first-party Expo SDK 58 test preset, aligns with `babel-preset-expo` (Jest 30), provides built-in `react-native` and Expo module mocks, and resolves platform-suffixed files (`.native.ts`, `.web.ts`) needed by upcoming persistence adapters (`expo-sqlite/kv-store` on native vs `window.localStorage` on web).
- **Alternatives considered**: Vitest offers fast native ESM/TS execution and built-in `bench`, but requires custom aliases and manual mocking for `react-native`, `expo-*`, and platform-suffixed files; it can still be revisited later only if dedicated micro-benchmarks need it.

### 2. Jest Configuration (`jest.config.js`)

- **Decision**: Create `jest.config.js` at the repository root with:
  - `preset: "jest-expo"`
  - `testMatch: ["<rootDir>/src/**/*.test.{ts,tsx}", "<rootDir>/tests/**/*.test.{ts,tsx}"]`
  - `moduleNameMapper` ordered with `"^@/assets/(.*)$": "<rootDir>/assets/$1"` before `"^@/(.*)$": "<rootDir>/src/$1"`
  - `setupFilesAfterEnv: ["<rootDir>/tests/setup.ts"]`
  - `clearMocks: true`
  - `coverageDirectory: "<rootDir>/coverage"`
  - `collectCoverageFrom: ["src/**/*.{ts,tsx}", "!src/**/*.d.ts", "!src/**/*.test.{ts,tsx}"]`
- **Rationale**: Explicit `testMatch` restricts execution to `*.test.{ts,tsx}` under `src/` and `tests/` so non-test files under `tests/` (`tests/setup.ts` and future helpers, fixtures, or mocks) are never picked up as suites. Ordering `@/assets/*` before `@/*` prevents `@/*` from shadowing asset imports. Using `<rootDir>` instead of `__dirname` keeps `jest.config.js` compliant with ESLint `no-undef` without adding Node globals overrides.

### 3. npm Scripts and Ignore Rules

- **Decision**: Add `"test": "jest"`, `"test:watch": "jest --watch"`, and `"test:coverage": "jest --coverage"` to `package.json` while keeping `"check": "npm run lint && npm run types"` unchanged. Add `coverage/` to `.gitignore` and `.prettierignore`, and add `"coverage/**"` to `globalIgnores` in `eslint.config.js`.
- **Rationale**: Keeping `npm run check` strictly static preserves fast commit-by-commit lint/type checks per `AGENTS.md`, while dedicated test scripts allow running suites and coverage on demand. Ignoring `coverage/` prevents generated HTML/LCOV reports from polluting `git status`, `npm run lint`, or `npm run format:all`.

### 4. Shared Test Setup (`tests/setup.ts`)

- **Decision**: Create only `tests/setup.ts` containing `afterEach(() => { jest.restoreAllMocks(); });`, without creating empty `.gitkeep` directories (`tests/fixtures/`, `tests/mocks/`, `tests/integration/`).
- **Rationale**: Pairing `clearMocks: true` in `jest.config.js` with `jest.restoreAllMocks()` in `afterEach` guarantees both mock call history and `jest.spyOn` implementations are reset between tests. Subdirectories under `tests/` will be created only when concrete files land in Phase 2 (such as in-memory canonical portfolio scenarios and Zod migration test payloads, with no database or seed setup needed).

### 5. Baseline Co-located Test (`src/utils/styles.test.ts`)

- **Decision**: Add `src/utils/styles.test.ts` importing `cn`, `mergeClassNames`, and `mergeStyles` via `@/utils/styles` and covering undefined overrides, class conflict merging, and `StyleSheet.flatten` style merging.
- **Rationale**: A single fast unit test validates TypeScript compilation, `@/*` alias resolution, `cn` module resolution, `react-native` `StyleSheet` execution under `jest-expo`, `tests/setup.ts` loading, and ESLint arrow-function compliance end-to-end.

## Risks / Trade-offs

- **Expo SDK 58 / React 19.3 / Jest 30 version alignment** -> Installing via `npx expo install` pins the SDK-compatible `jest-expo` and `jest` versions; verified by running `npm test` and `npm run check`.
- **ESM-only third-party packages in future tests** -> `cn` already ships CommonJS (`./dist/index.cjs`), so `src/utils/styles.test.ts` runs under default `jest-expo` `transformIgnorePatterns`. If future tests import ESM-only packages (such as `d3-shape` or `d3-scale`), extend `transformIgnorePatterns` in `jest.config.js` in that change.
- **Strict ESLint arrow-function rules and TypeScript 6 global types in test files** -> Author all test helpers and callbacks as arrow functions; because TypeScript 6 defaults `compilerOptions.types` to `[]`, `tsconfig.json` explicitly sets `"types": ["jest"]` so `@types/jest` globals (`describe`, `it`, `expect`, `afterEach`, `jest`) type-check without leaking unrelated `@types/*` packages, while `no-undef` is already off for `**/*.ts` / `**/*.tsx` in `eslint-config-expo`.
