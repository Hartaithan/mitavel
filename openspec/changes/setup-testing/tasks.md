# Tasks

## 1. Install and Configure Jest Testing Stack

- [x] 1.1 Install Expo-compatible `jest-expo`, `jest`, and `@types/jest` as `devDependencies` via `npx expo install -- --save-dev jest-expo jest @types/jest`, create `jest.config.js` (`jest-expo` preset, `testMatch` for `src/**/*.test.{ts,tsx}` and `tests/**/*.test.{ts,tsx}`, `moduleNameMapper` for `@/assets/*` before `@/*`, `setupFilesAfterEnv` pointing to `<rootDir>/tests/setup.ts`, `clearMocks: true`, coverage config), add `"types": ["jest"]` to `tsconfig.json`, add `test`, `test:watch`, and `test:coverage` scripts to `package.json` (keeping `check` unchanged), ignore `coverage/` in `.gitignore`, `.prettierignore`, and `eslint.config.js` (`globalIgnores`), create `tests/setup.ts` (`afterEach(() => { jest.restoreAllMocks(); })`), and verify `npm run check` passes.

## 2. Add Baseline Tests and Verify End-to-End

- [ ] 2.1 Create `src/utils/styles.test.ts` covering `cn`, `mergeClassNames`, and `mergeStyles` (imported via `@/utils/styles`, including undefined overrides, class conflict merging, and `StyleSheet.flatten` style merging), verify `npx jest --listTests` discovers only `*.test.{ts,tsx}` files (excluding `tests/setup.ts`), and verify `npm run check`, `npm test`, and `npm run test:coverage` all pass with zero errors and no untracked coverage artifacts in `git status`.
