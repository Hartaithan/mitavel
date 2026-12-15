# Delta for rollovers-and-cashflows-engine

## MODIFIED Requirements

### Requirement: Multi-Currency Portfolio Aggregation, Idle Capital, and Income Series

The projection SHALL return `openingSnapshot` (after roll-forward), monthly snapshots, and totals per currency and in `displayCurrency` (manual FX, minor-unit rounding). Snapshots SHALL report `activeBalance`, `cumulativeIdleCapital`, `totalCapital`, `cumulativeInterestWithdrawn`, `monthlyRunRate`, `weightedAverageRate`, `monthlyPaidInterest`, and `monthlyAccruedInterest`; totals SHALL separate `principal` (`openingCapital`, `netContributions`, `investedCapital`) from `interest`.

#### Scenario: Aggregating RUB and USD instruments and preserving total capital after withdraw maturity

- **WHEN** a portfolio opens with `4,050,000` RUB in RUB instruments and `5,000` USD in a USD deposit (`displayCurrency: "RUB"`, `1 USD = 90 RUB`), and later a `1,000,000` RUB deposit matures with `withdraw`
- **THEN** `openingSnapshot` reports `activeBalance: 4,500,000` RUB, `totalCapital: 4,500,000` RUB, and a balance-weighted `weightedAverageRate` across both native currencies and `displayCurrency`; after the `1,000,000` RUB `withdraw` maturity, `activeBalance` decreases by `1,000,000` RUB while `cumulativeIdleCapital` increases by `1,000,000` RUB so `totalCapital` does not drop, and `weightedAverageRate` reflects only the remaining active instruments (`0` if `activeBalance === 0`)

#### Scenario: Separating own invested capital from earned interest when cash flows are active

- **WHEN** a portfolio opens with `1,000,000` RUB, receives `120,000` RUB in recurring contributions, has `20,000` RUB in withdrawals, and earns `130,000` RUB in accrued interest over the horizon
- **THEN** `totals.principal` reports `openingCapital: 1,000,000`, `netContributions: 100,000`, and `investedCapital: 1,100,000` separately from `totals.interest.accrued` and `totals.interest.paid`, both per currency and converted into `displayCurrency`

#### Scenario: Changing display currency or manual FX rate updates converted totals only

- **WHEN** the same portfolio is projected with `displayCurrency: "USD"` or an updated manual FX rate `1 USD = 100 RUB`
- **THEN** converted display-currency snapshots, `weightedAverageRate`, income series, `principal` totals, and interest totals reflect the selected currency and rate while every instrument's native balance and per-currency breakdown remain unchanged

## ADDED Requirements

### Requirement: Effective Portfolio Yield Calculation Under Active Modifiers

The projection engine SHALL provide a pure deterministic helper (`computeEffectiveYield`) that computes `nominalAnnualRate`, `afterTaxAnnualRate`, and `realAnnualRate` from `nominalAnnualRate`, `afterTaxEnabled`, optional `taxDragRatio` in `[0, 1]`, and `inflationBasis` (`"off"`, `"official"`, or `"personal"`) with non-negative annual inflation rates using the exact Fisher equation `(1 + baseRate) / (1 + inflationRate) - 1`.

#### Scenario: Computing nominal, after-tax, and positive or negative real annual yield

- **WHEN** `computeEffectiveYield` runs with `nominalAnnualRate: 0.12`, `afterTaxEnabled: true`, `taxDragRatio: 0.13`, and `inflationBasis: "official"` (`officialInflationRate: 0.07`), and again with `inflationBasis: "personal"` (`personalInflationRate: 0.14`)
- **THEN** `afterTaxAnnualRate` equals `0.1044` in both cases, the official-inflation run returns a positive `realAnnualRate` equal to `(1 + 0.1044) / (1 + 0.07) - 1`, and the personal-inflation run returns a negative `realAnnualRate` equal to `(1 + 0.1044) / (1 + 0.14) - 1`

#### Scenario: Computing effective yield when tax is disabled or inflation is off

- **WHEN** `computeEffectiveYield` runs with `nominalAnnualRate: 0.12`, `afterTaxEnabled: false`, `taxDragRatio: 0.13`, and `inflationBasis: "official"` (`officialInflationRate: 0.07`), and again with `inflationBasis: "off"`
- **THEN** `afterTaxAnnualRate` equals `0.12` in both runs, the official-inflation run computes `realAnnualRate` from `nominalAnnualRate` as `(1 + 0.12) / (1 + 0.07) - 1`, and the `inflationBasis: "off"` run returns `realAnnualRate === 0.12`

#### Scenario: Rejecting invalid rate inputs

- **WHEN** `computeEffectiveYield` receives a non-finite rate, negative `nominalAnnualRate`, `taxDragRatio` outside `[0, 1]`, or an inflation rate `< 0`
- **THEN** it throws a `RangeError`
