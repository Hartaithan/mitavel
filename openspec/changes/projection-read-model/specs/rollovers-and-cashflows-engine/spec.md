# Rollovers and Cashflows Engine Delta Specification

## ADDED Requirements

### Requirement: Native Projection Entry Point and Engine Version Constant

`src/features/projection-engine/` SHALL export `runNativePortfolioProjection(input)` producing native-currency opening snapshots, monthly snapshots, and events without FX conversion overhead, alongside an integer `PROJECTION_ENGINE_VERSION` constant for read-model cache invalidation.

#### Scenario: Backward-compatible parity with runPortfolioProjection

- **WHEN** `runPortfolioProjection(input)` is called on any valid portfolio input
- **THEN** it delegates to `runNativePortfolioProjection` followed by display-currency aggregation
- **AND** produces byte-for-byte identical outputs to the pre-refactor engine across all existing unit and integration tests.

---

### Requirement: Elimination of Redundant Hot-Loop and Aggregation Overhead

The projection engine SHALL validate inputs and routing graphs once per projection call, hoist payout-schedule invariant checks out of the daily accrual loop, and group payout/maturity events by `monthKey` in a single pass during monthly snapshot aggregation.

#### Scenario: Reduced latency under canonical and extended benchmarks

- **WHEN** `npm run bench` runs after Phase 1 optimizations
- **THEN** both `canonical-18m` and `extended-120m-10-instruments` remain well below their latency budgets with measurably lower median single-run and batch-of-5 durations.
