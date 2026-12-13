# Design

## Context

`rollovers-and-cashflows-engine` is the second Phase 2 deliverable in `docs/roadmap.md`, building directly on the pure TypeScript accrual core established by `core-accrual-engine` (`src/features/projection-engine/`) and the offline currency utilities established by `i18n-and-currency` (`src/utils/currency.ts`, `src/utils/currency-converter.ts`). See `proposal.md` for motivation and `specs/rollovers-and-cashflows-engine/spec.md` for behavioral requirements.

Existing foundations reused directly:

- `runAccrualEngine` and `IntradayHooks` (`onMaturityTransition`, `onScheduledCashFlow`, `onTaxAndExpenseOutflow`) with uniform `creditBalance`/`debitBalance` helpers and `min_monthly_balance` tracking.
- Pure Gregorian calendar arithmetic (`addDays`, `diffDays`, `addMonths`, `clampDayOfMonth`, `parseCalendarDate`, `assertCalendarDate`) in `src/features/projection-engine/utils/calendar-date.ts`.
- Pure currency helpers (`createCurrencyConverter`, `DEFAULT_DISPLAY_CURRENCY`, `DEFAULT_FX_RATES`, `roundToCurrencyMinorUnits`, `isCurrencyCode`) in `@/utils/currency`, `@/utils/currency-converter`, `@/constants/currencies`, and `@/models/currency`.

## Goals / Non-Goals

**Goals:**

- Compose `runAccrualEngine` via `IntradayHooks` to implement Phase 4 (`maturity_transition`) and Phase 5 (`scheduled_cash_flow`) without duplicating or destabilizing the daily accrual loop.
- Keep `src/features/projection-engine/` strictly pure TypeScript with zero React, Expo, Zustand, storage, Zod, or external date-library imports.
- Expose a clean top-level `runPortfolioProjection` API that accepts instruments, cash-flow rules, `displayCurrency`, `fxRates`, `calculationAnchorDate`, `horizonMonths`, and optional downstream `onTaxAndExpenseOutflow` hook for Phase 4 calculation modes.
- Provide reusable anonymized canonical portfolio fixtures and verifiable live-recalculation latency benchmarks.

**Non-Goals:**

- Zustand store integration, Zod validation schemas, or persisted draft/baseline state (`portfolio-store-and-draft-state`).
- Phase 6 tax, inflation, and monthly expenses overlay modifiers (Phase 4 changes).
- UI screens, charts, or maturity-planning before/after comparison UI (Phase 3 changes).

## Module Architecture

```text
src/features/projection-engine/
+-- models/
|   +-- instrument.ts                # Extend TermDepositInstrument with optional maturityAction
|   +-- cash-flow.ts                 # CashFlowRule (one_off | recurring, currency derived from target),
|   |                                # validation errors, events, CashFlowWarning union
|   +-- maturity.ts                  # MaturityAction union, validation errors, events, MaturityWarning union
|   +-- portfolio-projection.ts      # CurrencyBreakdown<T>, PortfolioProjectionInput, PortfolioWarning union,
|                                    # OpeningPortfolioSnapshot, MonthlyPortfolioSnapshot,
|                                    # ProjectionTotalsMetrics, PortfolioProjectionEvents, PortfolioProjectionResult
+-- utils/
|   +-- maturity-validation.ts       # Shape/static validateMaturityActions & pre-anchor matured deposits
|   +-- maturity-validation.test.ts
|   +-- maturity-transition.ts       # Phase 4 runtime maturity transition execution
|   +-- maturity-transition.test.ts
|   +-- cash-flow-schedule.ts        # Structural & static validateCashFlowRules, date matching, Phase 5 execution
|   +-- cash-flow-schedule.test.ts
|   +-- portfolio-aggregation.ts     # Multi-currency aggregation, idle capital, dual income series, monthlyRunRate
|   +-- portfolio-aggregation.test.ts
+-- engine/
    +-- portfolio-projection.ts      # Top-level runPortfolioProjection composing runAccrualEngine
    +-- portfolio-projection.test.ts
tests/
+-- fixtures/
|   +-- canonical-portfolio.ts       # Anonymized canonical 18-month scenario fixture (docs/product.md #3)
+-- rollovers-and-cashflows-engine.test.ts  # End-to-end canonical reference checkpoints & smoke perf check
scripts/
+-- bench-projection-engine.ts       # Dedicated npm run bench script (single + batch latency benchmarks)
```

## Decisions

### 1. Compose `runAccrualEngine` via `IntradayHooks` Without Modifying `core-accrual-engine`

- **Decision**: Implement `runPortfolioProjection` as an orchestrator that validates `maturityAction`, cash-flow rules, and FX/currency inputs, wires Phase 4 (`onMaturityTransition`) and Phase 5 (`onScheduledCashFlow`) handlers into `runAccrualEngine({ ..., hooks })` (passing through any optional `onTaxAndExpenseOutflow` hook for Phase 4 modes), and post-processes snapshots and events into multi-currency totals and series. `runAccrualEngine` itself ignores `maturityAction` and leaves matured deposit balances untouched; `runPortfolioProjection` owns the portfolio-level semantics where matured deposits debit to `0` and move into active targets or `cumulativeIdleCapital`.
- **Rationale**: Keeps `core-accrual-engine` behavior, validation, and `SimulationWarning` completely unchanged, reuses `creditBalance`/`debitBalance` (including automatic `minBalance` tracking on withdrawals), and avoids duplicating the daily accrual loop.
- **Alternative considered**: Embedding maturity actions and validation inside `core-accrual-engine/engine/validation.ts` and `phases.ts`; rejected because it would mutate `core-accrual-engine`'s spec contract and couple orthogonal layers.

### 2. Maturity Actions, Planned Successor Opening Balance, and Pre-Anchor Matured Deposits

- **Decision**: Add optional `maturityAction?: MaturityAction` to `TermDepositInstrument`:
  - `{ kind: "rollover"; targetInstrumentId: InstrumentId; amount?: number }` (`amount`, when provided, must be finite and `> 0`, else `RangeError`)
  - `{ kind: "transfer"; targetInstrumentId: InstrumentId }`
  - `{ kind: "withdraw" }` (default when omitted)
    On `maturityDate` in Phase 4 (processed in deterministic lexical source `id` order):
  - If the maturing deposit has `balance === 0`, emit no maturity event.
  - Otherwise debit the maturing deposit's full `balance` to `0`.
  - For `rollover`: require `successor.startDate === source.maturityDate`, same currency, and active status on `maturityDate` (not matured). Both `term_deposit` and `savings_account` successors are allowed, and `successor.capabilities.replenishable === false` is permitted because rollover supplies opening principal. Any non-zero `successor.balance` is treated as an intentional opening top-up (`balanceAnchorDate === startDate`), so rollover adds principal onto it naturally (and later moving `balanceAnchorDate` forward automatically disables the historical rollover via `date >= balanceAnchorDate`). Multiple deposits maturing on the same date may roll into the same successor. If custom `amount > balance`, clamp to `balance` and emit `maturity_rollover_amount_clamped`; any remainder `balance - appliedAmount` is recorded in `maturityWithdrawn` / `cumulativeIdleCapital`.
  - For `transfer`: require `target.capabilities.replenishable === true`, same currency, and active status (not dormant, not matured, not maturing on the same date). Note that a Phase 4 credit on the 1st of a month to a `min_monthly_balance` savings account runs after Phase 3 and therefore does not raise that month's `minBalance`.
  - Any invalid or unavailable target falls back to `withdraw` with `maturity_fallback_to_withdraw` and records the balance in `maturityWithdrawn` / `cumulativeIdleCapital`.
  - Pre-anchor matured deposits (`maturityDate < simulationStartDate` or `< balanceAnchorDate`): excluded from `activeBalance`, do not run `maturityAction`, and are skipped by `validateMaturityActions(instruments, referenceDate?)`. If such a deposit still has `balance > 0`, count its balance in initial `cumulativeIdleCapital` and emit `matured_before_anchor_with_balance`.
  - Static validation (`validateMaturityActions`) checks missing target, self-target, cross-currency target, `transfer` non-replenishable or unavailable dates (`target.maturityDate <= source.maturityDate` or `target.startDate > source.maturityDate`), and `rollover` `target.startDate !== source.maturityDate`. No DFS cycle check is needed because `startDate === maturityDate` combined with `maturityDate > startDate` makes cycles impossible.
  - **UI contracts (Phase 3)**: Rollover UI defaults successor `balance` to `0`, labels it "Additional opening deposit", and displays `transfer X + deposit Y = Z`; UI derives and synchronizes successor `startDate` from source `maturityDate`.
- **Rationale**: Keeps rollover semantics exact without a complex "cash in transit" state machine for gap days (long gaps are already expressed via `withdraw` + standalone planned deposit), while preventing accidental capital drops via `cumulativeIdleCapital`.
- **Alternative considered**: Supporting delayed-gap rollovers (`startDate > maturityDate`) or banning `successor.balance > 0`; rejected because gap tracking adds disproportionate state/edge-case complexity for MVP and banning `balance > 0` blocks "roll over + add extra cash" into non-replenishable deposits.

### 3. Cash-Flow Rules (Target-Inherited Currency), Validation, and Shortfall Handling

- **Decision**: Model `CashFlowRule` without a redundant `currency` field (currency is inherited from `targetInstrumentId`), with `id`, `name?`, `direction: "contribution" | "withdrawal"`, `targetInstrumentId`, `amount` (`> 0`, rounded via `roundToCurrencyMinorUnits` when applied), and `schedule`:
  - `one_off`: `{ kind: "one_off"; date: CalendarDate }`
  - `recurring`: `{ kind: "recurring"; cadence: "weekly" | "biweekly" | "monthly" | "quarterly" | "annual"; startDate: CalendarDate; endDate?: CalendarDate; dayOfMonth?: number }` (`endDate` is inclusive; `dayOfMonth` is forbidden on `weekly`/`biweekly` with `RangeError`; for `monthly`/`quarterly`/`annual`, occurrences follow months `startMonth + k * step` with `step` in `{1, 3, 12}` and `clampDayOfMonth`, starting from the first date `>= startDate`).
  - Provide both structural validation (`RangeError` on malformed inputs, duplicate IDs, `amount <= 0`, `endDate < startDate`, invalid `dayOfMonth`) and static UI validation `validateCashFlowRules(rules, instruments)` returning `{ valid, errors }` (missing target, `replenishable: false` for contribution, `partialWithdrawalAllowed: false` for withdrawal).
  - In Phase 5, match rules for `date`, sort `contribution` before `withdrawal` then lexical `id`. Silently skip `one_off` rules when `date < target.balanceAnchorDate` (no warning). Enforce `status === "active"` and capability flags, skipping unmet rules with `cash_flow_skipped`. Clamp withdrawals exceeding `balance` to available `balance` (skipping debit when `balance === 0`) and emit `cash_flow_insufficient_balance` with `requestedAmount` and `appliedAmount`.
  - **UI contracts (Phase 3)**: When changing an instrument's currency or retargeting a rule, UI warns "N cash-flow rules affected"; UI groups repeated recurring warnings by `(ruleId, code, reason)`.
  - Inter-instrument cash-flow transfer (`kind: "transfer"`) is explicitly out of scope for this change.
- **Rationale**: Inheriting currency from the target prevents silent currency-mismatch bugs when editing instruments; separating structural `RangeError` from static UI validation matches `validateInterestRouting` and `validateMaturityActions`.
- **Alternative considered**: Storing `currency` on `CashFlowRule` or aggregating recurring warnings inside the engine; rejected to keep rule schemas minimal and per-event test assertions straightforward.

### 4. Structured i18n-Ready `PortfolioWarning` Union

- **Decision**: Keep `core-accrual-engine`'s `SimulationWarning` (`code: "routing_fallback_to_withdraw"`) untouched and define `PortfolioWarning` as a discriminated union by `code`:
  - `SimulationWarning` (`routing_fallback_to_withdraw`)
  - `MaturityWarning`:
    - `maturity_fallback_to_withdraw` (`date`, `sourceInstrumentId`, `targetInstrumentId`, `actionKind`, `reason`, `amount`, `currency`, `message`)
    - `maturity_rollover_amount_clamped` (`date`, `sourceInstrumentId`, `targetInstrumentId`, `requestedAmount`, `appliedAmount`, `currency`, `message`)
    - `matured_before_anchor_with_balance` (`date`, `sourceInstrumentId`, `balance`, `currency`, `message`)
  - `CashFlowWarning`:
    - `cash_flow_skipped` (`date`, `ruleId`, `targetInstrumentId`, `direction`, `reason`: `"missing_target" | "target_dormant" | "target_matured" | "target_not_replenishable" | "withdrawal_not_allowed"`, `amount`, `currency?`, `message`)
    - `cash_flow_insufficient_balance` (`date`, `ruleId`, `targetInstrumentId`, `requestedAmount`, `appliedAmount`, `currency`, `message`)
      `message` is debug-only English text; UI formats localized messages (`en`/`ru`) strictly from `code` and structured fields.
- **Rationale**: Enables clean, type-safe i18n rendering in Phase 3 without parsing English strings or breaking `core-accrual-engine`.
- **Alternative considered**: Widening `SimulationWarning` in `core-accrual-engine` with optional bags of fields; rejected because it degrades type safety and modifies `core-accrual-engine`.

### 5. Opening Snapshot, Idle Capital, Dual Income Series, `monthlyRunRate`, and Clear Total Names

- **Decision**: Capture `openingSnapshot` at start of `calculationAnchorDate` (post roll-forward, without modifying `runAccrualEngine`: directly from input balances when no roll-forward occurs, or from end-of-day state on `calculationAnchorDate - 1` via the Phase 5 hook). Use `createCurrencyConverter(fxRates)` in `portfolio-aggregation.ts` to produce uniform `CurrencyBreakdown<T>` (`{ byCurrency, inDisplayCurrency }`) structures:
  - `OpeningPortfolioSnapshot.metrics` (`CurrencyBreakdown<PortfolioSnapshotMetrics>`) and `MonthlyPortfolioSnapshot.metrics` (`CurrencyBreakdown<MonthlySnapshotMetrics>`):
    - `activeBalance`, `cumulativeIdleCapital`, `totalCapital` (`activeBalance + cumulativeIdleCapital`), `cumulativeInterestWithdrawn`, `monthlyRunRate` (sum of `balance * annualRate / 12` over active instruments)
    - On monthly snapshots: `monthlyPaidInterest` (payouts emitted in that month) and `monthlyAccruedInterest` (interest accrued for that calendar month, attributing `min_monthly_balance` settlements to their accrued month; note that an unsettled final calendar month of a `min_monthly_balance` account is not settled in `core-accrual-engine`'s `totalAccrued` and is documented as a known boundary behavior).
  - `PortfolioProjectionTotals` (`CurrencyBreakdown<ProjectionTotalsMetrics>`) grouped by domain:
    - `endingCapital`: `{ active, idle, total }`
    - `interest`: `{ accrued, paid, routed, withdrawn }`
    - `cashFlows`: `{ contributions, withdrawals }`
    - `maturities`: `{ rolledOver, transferred, withdrawn }` (`withdrawn` includes `withdraw`, custom rollover remainders, and fallback amounts)
  - `PortfolioProjectionResult.events`: `{ payouts, maturities, cashFlows }`.
  - Note on Phase 6 pass-through: `onTaxAndExpenseOutflow` outflows are accounted for by Phase 4 calculation modes on top of the base projection result.
- **Rationale**: Eliminates capital cliff artifacts on `withdraw` maturities, gives dashboard KPIs a noise-free `monthlyRunRate` alongside both cash-basis (`monthlyPaidInterest`) and accrual-basis (`monthlyAccruedInterest`) series, and removes naming ambiguity across totals.
- **Alternative considered**: Returning only `endingBalance` and payout-only `monthlyIncome`; rejected because capital cliffs and `first_day_of_month` payout shifts distort dashboard charts and maturity-impact deltas.

### 6. Dedicated Benchmark Script Alongside Non-Flaky Test Smoke Check

- **Decision**: Pre-index cash-flow rules and maturity lookup maps once before `runAccrualEngine`. Keep a generous non-flaky smoke latency assertion (`< 500` ms) inside `tests/rollovers-and-cashflows-engine.test.ts` so `npm test` stays reliable across loaded CI/dev environments, and provide a dedicated `npm run bench` script (`scripts/bench-projection-engine.ts`) that measures warm single-run and batch-of-5 runs (simulating live-preview deltas) against strict targets (`< 50` ms canonical 18-month single run, `< 250` ms 120-month 10-instrument single run).
- **Rationale**: Node (V8 JIT) is significantly faster than Hermes on low-end Android devices; measuring both single-run and batch-of-5 runs in a dedicated script gives realistic headroom visibility without introducing Jest worker flakiness.
- **Alternative considered**: Enforcing tight millisecond thresholds inside parallel Jest runs; rejected due to CI flakiness.

## Risks / Trade-offs

- [User enters principal into both maturing deposit and linked rollover successor in UI] -> Mitigated by Phase 3 UI defaults (`balance: 0`, "Additional opening deposit" label, and `transfer X + deposit Y = Z` preview).
- [Roll-forward double-counting when maturity or cash flow occurs before a target's `balanceAnchorDate`] -> Phase 4 and Phase 5 handlers enforce `ctx.date >= target.instrument.balanceAnchorDate` and suppress recording events/warnings/totals whenever `ctx.isRollForward` is `true`.
- [Node V8 vs mobile Hermes latency gap] -> Tracked via `npm run bench` with batch-of-5 preview runs and low-allocation indexing; future optimization (e.g., numeric day-index loop in `phases.ts`) remains an isolated internal refactor if Hermes profiling ever requires it.
- [Unsettled final calendar month for `min_monthly_balance` accounts at horizon end] -> Documented explicitly: `core-accrual-engine` settles `min_monthly_balance` on the 1st of the following month, so `interestAccrued` and `monthlyAccruedInterest` align with settled core behavior.
