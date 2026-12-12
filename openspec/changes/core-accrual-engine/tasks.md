# Tasks

## 0. Rename Engine Module Path in Project Docs

- [x] 0.1 Update module path references from `src/features/simulation-engine/` to `src/features/projection-engine/` in `AGENTS.md` and `docs/architecture.md`; verify no active project docs reference `simulation-engine` and `npm run check` passes.

## 1. Calendar Date Utilities

- [x] 1.1 Create pure TypeScript `CalendarDate` types (`src/features/projection-engine/models/calendar-date.ts`), pure Gregorian calendar arithmetic (`src/features/projection-engine/utils/calendar-date.ts`: `parseCalendarDate`, `isValidCalendarDate`, `assertCalendarDate`, `isLeapYear`, `daysInYear`, `daysInMonth`, `addDays`, `diffDays`, `addMonths`, `compareCalendarDates`, `isFirstDayOfMonth`, `isLastDayOfMonth`, `resolveDayOfMonth`), and co-located unit tests (`src/features/projection-engine/utils/calendar-date.test.ts` covering malformed/impossible dates like `2026-02-29` and `2026-04-31`, leap-year rules `2026/2028/2100/2000`, month-end clamping, and day differences); verify `npm run check` and `npm test` pass.

## 2. Core Domain Models, Payout Schedules, and Routing Validation

- [x] 2.1 Create pure domain models (`src/features/projection-engine/models/instrument.ts` and `src/features/projection-engine/models/simulation.ts` covering `TermDepositInstrument`, `SavingsAccountInstrument`, capability flags, payout schedules, `daily_balance` / `min_monthly_balance` accrual bases, interest routing, 6 intraday phases, extensible `IntradayHooks` with `creditBalance`/`debitBalance` helpers, warnings, monthly snapshots, and engine input/result contracts), payout schedule helpers (`src/features/projection-engine/utils/payout-schedule.ts` + `.test.ts` validating integer `day_of_month` in `1..31`), and interest routing validator and runtime fallback resolver (`src/features/projection-engine/utils/routing.ts` + `.test.ts` covering self/multi-hop cycles, missing targets, `replenishable: false`, cross-currency checks, dormant future targets, and matured/same-day-maturing fallback); verify `npm run check` and `npm test` pass.

## 3. Core Accrual Engine & Intraday Pipeline

- [x] 3.1 Implement `runAccrualEngine` (`src/features/projection-engine/engine/accrual-engine.ts`) with upfront invariant validation (duplicate IDs, negative/non-finite numbers, `balanceAnchorDate > calculationAnchorDate` for `startDate <= calculationAnchorDate`, `balanceAnchorDate !== startDate` for `startDate > calculationAnchorDate`, `balanceAnchorDate < startDate`, `maturityDate <= startDate`, `min_monthly_balance` requiring `first_day_of_month`, and `1..120` month horizon + `<= 120` month roll-forward cap), start-of-day anchor semantics over `[calculationAnchorDate, addMonths(calculationAnchorDate, horizonMonths))`, `actual/365` and `actual/366` accrual (`D >= balanceAnchorDate`, `D > startDate`, `D <= maturityDate`), `daily_balance` and `min_monthly_balance` (integer `activeDaysInMonth`, post-Phase-3 1st-of-month initialization), 6-phase deterministic intraday ordering (`maturity_transition` marking matured before `onMaturityTransition`), sub-minor-unit carry-over, cycle pre-detection + runtime fallback warnings, roll-forward without double-crediting (`payoutDate < target.balanceAnchorDate`) and roll-forward event isolation, plus co-located unit tests (`src/features/projection-engine/engine/accrual-engine.test.ts`); verify `npm run check` and `npm test` pass.

## 4. Cross-Module Integration & Pure-Boundary Verification

- [ ] 4.1 Add cross-module integration tests in `tests/core-accrual-engine.test.ts` covering anonymized multi-deposit-to-savings routing scenarios (matching the deposit/savings accrual behavior from `docs/product.md`), leap-year transitions, permutation invariance, roll-forward isolation + same-day-maturity/dormant/cycle fallback scenarios, and static import-boundary checks confirming zero React, Expo, Zustand, storage, Zod, or `dayjs` imports under `src/features/projection-engine/`; verify `npm run check`, `npm test`, and `npx expo export --platform web` pass with zero errors.
