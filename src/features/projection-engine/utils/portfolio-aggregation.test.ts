import { DEFAULT_FX_RATES } from "@/constants/currencies";
import { runAccrualEngine } from "@/features/projection-engine/engine/accrual-engine";
import type { CashFlowEvent } from "@/features/projection-engine/models/cash-flow";
import type {
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type { MaturityEvent } from "@/features/projection-engine/models/maturity";
import type {
  AccrualEngineResult,
  InstrumentSnapshot,
} from "@/features/projection-engine/models/simulation";
import { createMaturityTransitionHandler } from "@/features/projection-engine/utils/maturity-transition";
import { aggregatePortfolioProjection } from "@/features/projection-engine/utils/portfolio-aggregation";
import { roundToCurrencyMinorUnits } from "@/utils/currency";
import { updateFxRate } from "@/utils/fx-rates";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

const buildOpeningFromEngine = (
  instruments: readonly ProjectionInstrument[],
  calculationAnchorDate: string,
): readonly InstrumentSnapshot[] =>
  instruments.map((instrument) => ({
    id: instrument.id,
    status:
      instrument.kind === "term_deposit" &&
      instrument.maturityDate < calculationAnchorDate
        ? "matured"
        : calculationAnchorDate < instrument.startDate
          ? "dormant"
          : "active",
    balance: instrument.balance,
    unroundedAccrued: 0,
  }));

describe("aggregatePortfolioProjection", () => {
  it("aggregates multi-currency RUB and USD portfolios in displayCurrency and preserves byCurrency on display/FX changes", () => {
    const rubDep: TermDepositInstrument = createTermDeposit({
      id: "dep-rub",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2027-01-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const usdDep: TermDepositInstrument = createTermDeposit({
      id: "dep-usd",
      currency: "USD",
      balance: 1_000,
      annualRate: 0.06,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2027-01-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const instruments = [rubDep, usdDep];

    const accrualResult = runAccrualEngine({
      instruments,
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 2,
    });
    const openingInstruments = buildOpeningFromEngine(
      instruments,
      "2026-01-01",
    );

    const rubAt90 = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: {},
      maturityEvents: [],
      cashFlowEvents: [],
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    expect(rubAt90.openingSnapshot.metrics.byCurrency.RUB).toEqual({
      activeBalance: 100_000,
      cumulativeIdleCapital: 0,
      totalCapital: 100_000,
      cumulativeInterestWithdrawn: 0,
      monthlyRunRate: 1_000,
      weightedAverageRate: 0.12,
    });
    expect(rubAt90.openingSnapshot.metrics.byCurrency.USD).toEqual({
      activeBalance: 1_000,
      cumulativeIdleCapital: 0,
      totalCapital: 1_000,
      cumulativeInterestWithdrawn: 0,
      monthlyRunRate: 5,
      weightedAverageRate: 0.06,
    });
    // 100,000 + 1,000 * 90 = 190,000; run-rate: 1,000 + 5 * 90 = 1,450
    // weightedAverageRate: (100,000 * 0.12 + 90,000 * 0.06) / 190,000 = 17,400 / 190,000
    expect(rubAt90.openingSnapshot.metrics.inDisplayCurrency).toEqual({
      activeBalance: 190_000,
      cumulativeIdleCapital: 0,
      totalCapital: 190_000,
      cumulativeInterestWithdrawn: 0,
      monthlyRunRate: 1_450,
      weightedAverageRate: expect.closeTo(17_400 / 190_000, 12),
    });

    const usdAt90 = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: {},
      maturityEvents: [],
      cashFlowEvents: [],
      displayCurrency: "USD",
      fxRates: DEFAULT_FX_RATES,
    });

    expect(usdAt90.openingSnapshot.metrics.byCurrency).toEqual(
      rubAt90.openingSnapshot.metrics.byCurrency,
    );
    expect(usdAt90.monthlySnapshots.map((s) => s.metrics.byCurrency)).toEqual(
      rubAt90.monthlySnapshots.map((s) => s.metrics.byCurrency),
    );
    expect(usdAt90.totals.byCurrency).toEqual(rubAt90.totals.byCurrency);
    // 100,000 / 90 + 1,000 = 2111.11; run-rate: 1,000 / 90 + 5 = 16.11
    expect(usdAt90.openingSnapshot.metrics.inDisplayCurrency).toEqual({
      activeBalance: 2_111.11,
      cumulativeIdleCapital: 0,
      totalCapital: 2_111.11,
      cumulativeInterestWithdrawn: 0,
      monthlyRunRate: 16.11,
      weightedAverageRate: expect.closeTo(17_400 / 190_000, 12),
    });

    const fxAt100 = updateFxRate(DEFAULT_FX_RATES, "USD", "RUB", 100);
    const rubAt100 = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: {},
      maturityEvents: [],
      cashFlowEvents: [],
      displayCurrency: "RUB",
      fxRates: fxAt100,
    });

    expect(rubAt100.openingSnapshot.metrics.byCurrency).toEqual(
      rubAt90.openingSnapshot.metrics.byCurrency,
    );
    expect(rubAt100.totals.byCurrency).toEqual(rubAt90.totals.byCurrency);
    // 100,000 + 1,000 * 100 = 200,000; run-rate: 1,000 + 5 * 100 = 1,500
    // weightedAverageRate: (100,000 * 0.12 + 100,000 * 0.06) / 200,000 = 0.09
    expect(rubAt100.openingSnapshot.metrics.inDisplayCurrency).toEqual({
      activeBalance: 200_000,
      cumulativeIdleCapital: 0,
      totalCapital: 200_000,
      cumulativeInterestWithdrawn: 0,
      monthlyRunRate: 1_500,
      weightedAverageRate: 0.09,
    });
  });

  it("preserves totalCapital across withdraw maturity and tracks pre-anchor initialIdleByCurrency", () => {
    const maturingDep: TermDepositInstrument = createTermDeposit({
      id: "dep-maturing",
      currency: "RUB",
      balance: 200_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-02-15",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "withdraw" },
    });
    const instruments = [maturingDep];
    const handler = createMaturityTransitionHandler();

    const accrualResult = runAccrualEngine({
      instruments,
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 3,
      hooks: {
        onMaturityTransition: handler.onMaturityTransition,
      },
    });
    const openingInstruments = buildOpeningFromEngine(
      instruments,
      "2026-01-01",
    );

    const result = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: { RUB: 50_000 },
      maturityEvents: handler.getEvents(),
      cashFlowEvents: [],
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    expect(result.openingSnapshot.metrics.inDisplayCurrency).toEqual({
      activeBalance: 200_000,
      cumulativeIdleCapital: 50_000,
      totalCapital: 250_000,
      cumulativeInterestWithdrawn: 0,
      monthlyRunRate: 2_000,
      weightedAverageRate: 0.12,
    });

    // January: still active, initial idle preserved
    const jan = result.monthlySnapshots[0];
    expect(jan.monthKey).toBe("2026-01");
    expect(jan.metrics.inDisplayCurrency.activeBalance).toBe(200_000);
    expect(jan.metrics.inDisplayCurrency.cumulativeIdleCapital).toBe(50_000);
    expect(jan.metrics.inDisplayCurrency.totalCapital).toBe(250_000);
    expect(jan.metrics.inDisplayCurrency.weightedAverageRate).toBe(0.12);

    // February: matured on 2026-02-15 -> active drops to 0, idle increases by 200,000
    const feb = result.monthlySnapshots[1];
    expect(feb.monthKey).toBe("2026-02");
    expect(feb.metrics.inDisplayCurrency.activeBalance).toBe(0);
    expect(feb.metrics.inDisplayCurrency.cumulativeIdleCapital).toBe(250_000);
    expect(feb.metrics.inDisplayCurrency.totalCapital).toBe(250_000);
    expect(feb.metrics.inDisplayCurrency.monthlyRunRate).toBe(0);
    expect(feb.metrics.inDisplayCurrency.weightedAverageRate).toBe(0);

    expect(result.totals.inDisplayCurrency.endingCapital).toEqual({
      active: 0,
      idle: 250_000,
      total: 250_000,
    });
    expect(result.totals.inDisplayCurrency.principal).toEqual({
      openingCapital: 250_000,
      netContributions: 0,
      investedCapital: 250_000,
    });
    expect(result.totals.inDisplayCurrency.maturities).toEqual({
      rolledOver: 0,
      transferred: 0,
      withdrawn: 200_000,
    });
  });

  it("attributes monthlyPaidInterest vs monthlyAccruedInterest for first_day_of_month shifts", () => {
    const savFirstDay: SavingsAccountInstrument = createSavingsAccount({
      id: "sav-first",
      currency: "RUB",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-08-31",
      balanceAnchorDate: "2026-09-01",
      accrualBasis: "daily_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const instruments = [savFirstDay];

    // Capture openingInstruments as of 2026-10-01 via a 1-month prefix run or explicit Sep accrued
    const sepRun = runAccrualEngine({
      instruments,
      calculationAnchorDate: "2026-09-01",
      horizonMonths: 1,
    });
    const openingInstruments: readonly InstrumentSnapshot[] =
      sepRun.monthlySnapshots[0].instruments;

    const accrualResult = runAccrualEngine({
      instruments,
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 2,
    });

    const result = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: {},
      maturityEvents: [],
      cashFlowEvents: [],
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    const oct = result.monthlySnapshots[0];
    const nov = result.monthlySnapshots[1];

    // Oct 1 pays September's 3,000; October itself accrues 3,100
    expect(oct.monthKey).toBe("2026-10");
    expect(oct.metrics.inDisplayCurrency.monthlyPaidInterest).toBe(3_000);
    expect(oct.metrics.inDisplayCurrency.monthlyAccruedInterest).toBe(3_100);

    // Nov 1 pays October's 3,100; November itself accrues 3,000
    expect(nov.monthKey).toBe("2026-11");
    expect(nov.metrics.inDisplayCurrency.monthlyPaidInterest).toBe(3_100);
    expect(nov.metrics.inDisplayCurrency.monthlyAccruedInterest).toBe(3_000);
  });

  it("attributes min_monthly_balance payouts to prior month, excludes pre-window payouts, and leaves unsettled final month at 0", () => {
    const savMin: SavingsAccountInstrument = createSavingsAccount({
      id: "sav-min",
      currency: "RUB",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-08-31",
      balanceAnchorDate: "2026-09-01",
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const instruments = [savMin];

    const accrualResult = runAccrualEngine({
      instruments,
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 2,
    });
    const openingInstruments = buildOpeningFromEngine(
      instruments,
      "2026-10-01",
    );

    const result = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: {},
      maturityEvents: [],
      cashFlowEvents: [],
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    const oct = result.monthlySnapshots[0];
    const nov = result.monthlySnapshots[1];

    // Oct 1 pays Sep's 3,000 -> counted in Oct paid, NOT in Oct accrued; Nov 1 pays Oct's 3,100 -> attributed to Oct accrued
    expect(oct.metrics.inDisplayCurrency.monthlyPaidInterest).toBe(3_000);
    expect(oct.metrics.inDisplayCurrency.monthlyAccruedInterest).toBe(3_100);

    // Nov 1 pays Oct's 3,100; Nov's own settlement is Dec 1 (outside window) -> Nov accrued is 0
    expect(nov.metrics.inDisplayCurrency.monthlyPaidInterest).toBe(3_100);
    expect(nov.metrics.inDisplayCurrency.monthlyAccruedInterest).toBe(0);
    expect(result.totals.inDisplayCurrency.interest.accrued).toBe(3_100);
  });

  it("scales min_monthly_balance first-month attribution when calculationAnchorDate is mid-month", () => {
    const savMinMid: SavingsAccountInstrument = createSavingsAccount({
      id: "sav-min-mid",
      currency: "RUB",
      balance: 365_000,
      annualRate: 0.1,
      startDate: "2026-08-31",
      balanceAnchorDate: "2026-09-01",
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const instruments = [savMinMid];

    const accrualResult = runAccrualEngine({
      instruments,
      calculationAnchorDate: "2026-10-16",
      horizonMonths: 2,
    });
    const openingInstruments = buildOpeningFromEngine(
      instruments,
      "2026-10-16",
    );

    const result = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: {},
      maturityEvents: [],
      cashFlowEvents: [],
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    const oct = result.monthlySnapshots[0];
    const nov = result.monthlySnapshots[1];
    const dec = result.monthlySnapshots[2];

    // Oct 16..31 is 16 of 31 days -> 3,100 * (16 / 31) = 1,600
    expect(oct.monthKey).toBe("2026-10");
    expect(oct.metrics.inDisplayCurrency.monthlyAccruedInterest).toBe(1_600);
    // Nov 1..30 is full month (settled Dec 1) -> 3,000
    expect(nov.monthKey).toBe("2026-11");
    expect(nov.metrics.inDisplayCurrency.monthlyAccruedInterest).toBe(3_000);
    // Dec 1..15 is unsettled -> 0
    expect(dec.monthKey).toBe("2026-12");
    expect(dec.metrics.inDisplayCurrency.monthlyAccruedInterest).toBe(0);
    expect(result.totals.inDisplayCurrency.interest.accrued).toBe(4_600);
  });

  it("includes only active instruments in monthlyRunRate (excluding dormant and matured)", () => {
    const activeDep = createTermDeposit({
      id: "dep-active",
      balance: 120_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-12-31",
    });
    const dormantDep = createTermDeposit({
      id: "dep-dormant",
      balance: 240_000,
      annualRate: 0.12,
      startDate: "2026-02-01",
      balanceAnchorDate: "2026-02-01",
      maturityDate: "2026-12-31",
    });
    const maturedDep = createTermDeposit({
      id: "dep-matured",
      balance: 60_000,
      annualRate: 0.12,
      startDate: "2025-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2025-12-31",
    });
    const instruments = [activeDep, dormantDep, maturedDep];

    const accrualResult = runAccrualEngine({
      instruments,
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 2,
    });
    const openingInstruments = buildOpeningFromEngine(
      instruments,
      "2026-01-01",
    );

    const result = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: {},
      maturityEvents: [],
      cashFlowEvents: [],
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    // Opening (Jan 1): only activeDep (120,000 * 0.12 / 12 = 1,200)
    expect(result.openingSnapshot.metrics.inDisplayCurrency.activeBalance).toBe(
      120_000,
    );
    expect(
      result.openingSnapshot.metrics.inDisplayCurrency.monthlyRunRate,
    ).toBe(1_200);

    // Feb 28: dormantDep became active on Feb 1 -> active 360,000, runRate 3,600
    const feb = result.monthlySnapshots[1];
    expect(feb.metrics.inDisplayCurrency.activeBalance).toBe(360_000);
    expect(feb.metrics.inDisplayCurrency.monthlyRunRate).toBe(3_600);
  });

  it("computes complete totals across interest, cashFlows, and maturities with rollover remainder and fallback", () => {
    const depRoll = createTermDeposit({
      id: "dep-roll",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-02-01",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-target" },
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "dep-successor",
        amount: 60_000,
      },
    });
    const depSuccessor = createTermDeposit({
      id: "dep-successor",
      currency: "RUB",
      balance: 0,
      annualRate: 0.12,
      startDate: "2026-02-01",
      balanceAnchorDate: "2026-02-01",
      maturityDate: "2027-02-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const depFallback = createTermDeposit({
      id: "dep-fallback",
      currency: "RUB",
      balance: 40_000,
      annualRate: 0.1,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-02-10",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: {
        kind: "transfer",
        targetInstrumentId: "missing-target",
      },
      maturityAction: {
        kind: "transfer",
        targetInstrumentId: "missing-target",
      },
    });
    const depTransfer = createTermDeposit({
      id: "dep-transfer",
      currency: "RUB",
      balance: 30_000,
      annualRate: 0.1,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-02-10",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-target" },
    });
    const savTarget = createSavingsAccount({
      id: "sav-target",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.1,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      accrualBasis: "daily_balance",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const instruments = [
      depRoll,
      depSuccessor,
      depFallback,
      depTransfer,
      savTarget,
    ];

    const maturityEvents: readonly MaturityEvent[] = [
      {
        date: "2026-02-01",
        sourceInstrumentId: "dep-roll",
        currency: "RUB",
        actionKind: "rollover",
        outcome: "rollover",
        targetInstrumentId: "dep-successor",
        totalPrincipal: 100_000,
        movedAmount: 60_000,
        withdrawnAmount: 40_000,
      },
      {
        date: "2026-02-10",
        sourceInstrumentId: "dep-fallback",
        currency: "RUB",
        actionKind: "transfer",
        outcome: "withdraw_fallback",
        targetInstrumentId: "missing-target",
        totalPrincipal: 40_000,
        movedAmount: 0,
        withdrawnAmount: 40_000,
      },
      {
        date: "2026-02-10",
        sourceInstrumentId: "dep-transfer",
        currency: "RUB",
        actionKind: "transfer",
        outcome: "transfer",
        targetInstrumentId: "sav-target",
        totalPrincipal: 30_000,
        movedAmount: 30_000,
        withdrawnAmount: 0,
      },
    ];

    const cashFlowEvents: readonly CashFlowEvent[] = [
      {
        date: "2026-01-15",
        ruleId: "cf-contrib",
        targetInstrumentId: "sav-target",
        direction: "contribution",
        currency: "RUB",
        requestedAmount: 25_000,
        appliedAmount: 25_000,
      },
      {
        date: "2026-02-20",
        ruleId: "cf-withdraw",
        targetInstrumentId: "sav-target",
        direction: "withdrawal",
        currency: "RUB",
        requestedAmount: 10_000,
        appliedAmount: 10_000,
      },
    ];

    const accrualResult: AccrualEngineResult = {
      calculationAnchorDate: "2026-01-01",
      endDate: "2026-03-01",
      horizonMonths: 2,
      instruments: [
        {
          id: "dep-roll",
          status: "matured",
          balance: 0,
          unroundedAccrued: 0,
          totalAccrued: 1_019.18,
          totalPaid: 1_019.18,
        },
        {
          id: "dep-successor",
          status: "active",
          balance: 60_000,
          unroundedAccrued: 0,
          totalAccrued: 552.33,
          totalPaid: 552.33,
        },
        {
          id: "dep-fallback",
          status: "matured",
          balance: 0,
          unroundedAccrued: 0,
          totalAccrued: 438.36,
          totalPaid: 438.36,
        },
        {
          id: "dep-transfer",
          status: "matured",
          balance: 0,
          unroundedAccrued: 0,
          totalAccrued: 328.77,
          totalPaid: 328.77,
        },
        {
          id: "sav-target",
          status: "active",
          balance: 96_000,
          unroundedAccrued: 0,
          totalAccrued: 980.01,
          totalPaid: 980.01,
        },
      ],
      monthlySnapshots: [
        {
          date: "2026-01-31",
          instruments: [
            {
              id: "dep-roll",
              status: "active",
              balance: 100_000,
              unroundedAccrued: 986.3,
            },
            {
              id: "dep-successor",
              status: "dormant",
              balance: 0,
              unroundedAccrued: 0,
            },
            {
              id: "dep-fallback",
              status: "active",
              balance: 40_000,
              unroundedAccrued: 328.77,
            },
            {
              id: "dep-transfer",
              status: "active",
              balance: 30_000,
              unroundedAccrued: 246.58,
            },
            {
              id: "sav-target",
              status: "active",
              balance: 75_450,
              unroundedAccrued: 0,
            },
          ],
        },
        {
          date: "2026-02-28",
          instruments: [
            {
              id: "dep-roll",
              status: "matured",
              balance: 0,
              unroundedAccrued: 0,
            },
            {
              id: "dep-successor",
              status: "active",
              balance: 60_000,
              unroundedAccrued: 0,
            },
            {
              id: "dep-fallback",
              status: "matured",
              balance: 0,
              unroundedAccrued: 0,
            },
            {
              id: "dep-transfer",
              status: "matured",
              balance: 0,
              unroundedAccrued: 0,
            },
            {
              id: "sav-target",
              status: "active",
              balance: 96_000,
              unroundedAccrued: 0,
            },
          ],
        },
      ],
      payoutEvents: [
        {
          date: "2026-01-31",
          sourceInstrumentId: "sav-target",
          currency: "RUB",
          amount: 450,
          unroundedAmount: 450,
          routingOutcome: "capitalize",
          isMaturityPayout: false,
        },
        {
          date: "2026-02-01",
          sourceInstrumentId: "dep-roll",
          currency: "RUB",
          amount: 1_019.18,
          unroundedAmount: 1_019.18,
          routingOutcome: "transfer",
          targetInstrumentId: "sav-target",
          isMaturityPayout: true,
        },
        {
          date: "2026-02-10",
          sourceInstrumentId: "dep-fallback",
          currency: "RUB",
          amount: 438.36,
          unroundedAmount: 438.36,
          routingOutcome: "withdraw_fallback",
          isMaturityPayout: true,
        },
        {
          date: "2026-02-10",
          sourceInstrumentId: "dep-transfer",
          currency: "RUB",
          amount: 328.77,
          unroundedAmount: 328.77,
          routingOutcome: "withdraw",
          isMaturityPayout: true,
        },
        {
          date: "2026-02-28",
          sourceInstrumentId: "dep-successor",
          currency: "RUB",
          amount: 552.33,
          unroundedAmount: 552.33,
          routingOutcome: "withdraw",
          isMaturityPayout: false,
        },
        {
          date: "2026-02-28",
          sourceInstrumentId: "sav-target",
          currency: "RUB",
          amount: 530.01,
          unroundedAmount: 530.01,
          routingOutcome: "capitalize",
          isMaturityPayout: false,
        },
      ],
      totals: {
        totalAccrued: 3_318.65,
        totalPaid: 3_318.65,
        totalRouted: 1_019.18,
        totalWithdrawn: 1_319.46,
      },
      warnings: [],
    };

    const result = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments: buildOpeningFromEngine(instruments, "2026-01-01"),
      initialIdleByCurrency: {},
      maturityEvents,
      cashFlowEvents,
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    expect(result.totals.inDisplayCurrency).toEqual({
      endingCapital: {
        active: 156_000,
        idle: 80_000,
        total: 236_000,
      },
      principal: {
        openingCapital: 220_000,
        netContributions: 15_000,
        investedCapital: 235_000,
      },
      interest: {
        accrued: roundToCurrencyMinorUnits(3_318.65, "RUB"),
        paid: roundToCurrencyMinorUnits(3_318.65, "RUB"),
        routed: 1_019.18,
        withdrawn: 1_319.46,
      },
      cashFlows: {
        contributions: 25_000,
        withdrawals: 10_000,
      },
      maturities: {
        rolledOver: 60_000,
        transferred: 30_000,
        withdrawn: 80_000,
      },
    });
    expect(
      result.monthlySnapshots[1].metrics.inDisplayCurrency
        .cumulativeInterestWithdrawn,
    ).toBe(1_319.46);
  });

  it("handles an empty portfolio with zeroed display metrics and empty byCurrency maps", () => {
    const accrualResult = runAccrualEngine({
      instruments: [],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 2,
    });

    const result = aggregatePortfolioProjection({
      instruments: [],
      accrualResult,
      openingInstruments: [],
      initialIdleByCurrency: {},
      maturityEvents: [],
      cashFlowEvents: [],
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    expect(result.openingSnapshot).toEqual({
      date: "2026-01-01",
      instruments: [],
      metrics: {
        byCurrency: {},
        inDisplayCurrency: {
          activeBalance: 0,
          cumulativeIdleCapital: 0,
          totalCapital: 0,
          cumulativeInterestWithdrawn: 0,
          monthlyRunRate: 0,
          weightedAverageRate: 0,
        },
      },
    });
    expect(result.monthlySnapshots).toHaveLength(2);
    for (const snapshot of result.monthlySnapshots) {
      expect(snapshot.metrics).toEqual({
        byCurrency: {},
        inDisplayCurrency: {
          activeBalance: 0,
          cumulativeIdleCapital: 0,
          totalCapital: 0,
          cumulativeInterestWithdrawn: 0,
          monthlyRunRate: 0,
          weightedAverageRate: 0,
          monthlyPaidInterest: 0,
          monthlyAccruedInterest: 0,
        },
      });
    }
    expect(result.totals).toEqual({
      byCurrency: {},
      inDisplayCurrency: {
        endingCapital: { active: 0, idle: 0, total: 0 },
        principal: {
          openingCapital: 0,
          netContributions: 0,
          investedCapital: 0,
        },
        interest: { accrued: 0, paid: 0, routed: 0, withdrawn: 0 },
        cashFlows: { contributions: 0, withdrawals: 0 },
        maturities: { rolledOver: 0, transferred: 0, withdrawn: 0 },
      },
    });
  });

  it("computes multi-currency weightedAverageRate across snapshots and separates principal from interest across FX/displayCurrency changes", () => {
    const rubHigh = createTermDeposit({
      id: "dep-rub-high",
      currency: "RUB",
      balance: 200_000,
      annualRate: 0.15,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-02-15",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "withdraw" },
    });
    const rubSav = createSavingsAccount({
      id: "sav-rub",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.09,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const usdDep = createSavingsAccount({
      id: "sav-usd",
      currency: "USD",
      balance: 1_000,
      annualRate: 0.06,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const instruments = [rubHigh, rubSav, usdDep];
    const handler = createMaturityTransitionHandler();

    const accrualResult = runAccrualEngine({
      instruments,
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 2,
      hooks: {
        onMaturityTransition: handler.onMaturityTransition,
      },
    });
    const openingInstruments = buildOpeningFromEngine(
      instruments,
      "2026-01-01",
    );
    const cashFlowEvents: readonly CashFlowEvent[] = [
      {
        date: "2026-01-10",
        ruleId: "cf-rub-in",
        targetInstrumentId: "sav-rub",
        direction: "contribution",
        currency: "RUB",
        requestedAmount: 50_000,
        appliedAmount: 50_000,
      },
      {
        date: "2026-02-10",
        ruleId: "cf-rub-out",
        targetInstrumentId: "sav-rub",
        direction: "withdrawal",
        currency: "RUB",
        requestedAmount: 20_000,
        appliedAmount: 20_000,
      },
      {
        date: "2026-01-15",
        ruleId: "cf-usd-in",
        targetInstrumentId: "sav-usd",
        direction: "contribution",
        currency: "USD",
        requestedAmount: 500,
        appliedAmount: 500,
      },
      {
        date: "2026-02-20",
        ruleId: "cf-usd-out",
        targetInstrumentId: "sav-usd",
        direction: "withdrawal",
        currency: "USD",
        requestedAmount: 200,
        appliedAmount: 200,
      },
    ];

    const rubAt90 = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: { RUB: 25_000 },
      maturityEvents: handler.getEvents(),
      cashFlowEvents,
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    // Opening RUB: (200k * 0.15 + 100k * 0.09) / 300k = 0.13; USD: 0.06
    expect(
      rubAt90.openingSnapshot.metrics.byCurrency.RUB?.weightedAverageRate,
    ).toBeCloseTo(0.13, 12);
    expect(
      rubAt90.openingSnapshot.metrics.byCurrency.USD?.weightedAverageRate,
    ).toBeCloseTo(0.06, 12);
    // Display RUB at 90: (300k * 0.13 + 90k * 0.06) / 390k = 44,400 / 390,000
    expect(
      rubAt90.openingSnapshot.metrics.inDisplayCurrency.weightedAverageRate,
    ).toBeCloseTo(44_400 / 390_000, 12);

    // After Feb 15 withdraw maturity of rubHigh, only sav-rub (0.09) remains active in RUB
    const feb = rubAt90.monthlySnapshots[1];
    expect(feb.metrics.byCurrency.RUB?.weightedAverageRate).toBeCloseTo(
      0.09,
      12,
    );
    expect(feb.metrics.byCurrency.USD?.weightedAverageRate).toBeCloseTo(
      0.06,
      12,
    );

    // Principal separated from interest
    expect(rubAt90.totals.byCurrency.RUB?.principal).toEqual({
      openingCapital: 325_000,
      netContributions: 30_000,
      investedCapital: 355_000,
    });
    expect(rubAt90.totals.byCurrency.USD?.principal).toEqual({
      openingCapital: 1_000,
      netContributions: 300,
      investedCapital: 1_300,
    });
    // Display RUB at 90: opening 325,000 + 90,000 = 415,000; contributions 50,000 + 45,000 = 95,000;
    // withdrawals 20,000 + 18,000 = 38,000 -> netContributions 57,000 -> investedCapital 472,000
    expect(rubAt90.totals.inDisplayCurrency.principal).toEqual({
      openingCapital: 415_000,
      netContributions: 57_000,
      investedCapital: 472_000,
    });

    const fxAt100 = updateFxRate(DEFAULT_FX_RATES, "USD", "RUB", 100);
    const rubAt100 = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: { RUB: 25_000 },
      maturityEvents: handler.getEvents(),
      cashFlowEvents,
      displayCurrency: "RUB",
      fxRates: fxAt100,
    });

    expect(rubAt100.openingSnapshot.metrics.byCurrency).toEqual(
      rubAt90.openingSnapshot.metrics.byCurrency,
    );
    expect(rubAt100.totals.byCurrency).toEqual(rubAt90.totals.byCurrency);
    // Display RUB at 100: (300k * 0.13 + 100k * 0.06) / 400k = 45,000 / 400,000 = 0.1125
    expect(
      rubAt100.openingSnapshot.metrics.inDisplayCurrency.weightedAverageRate,
    ).toBeCloseTo(0.1125, 12);
    // Display RUB at 100: opening 425,000; netContributions 30,000 + 30,000 = 60,000; investedCapital 485,000
    expect(rubAt100.totals.inDisplayCurrency.principal).toEqual({
      openingCapital: 425_000,
      netContributions: 60_000,
      investedCapital: 485_000,
    });

    const usdAt100 = aggregatePortfolioProjection({
      instruments,
      accrualResult,
      openingInstruments,
      initialIdleByCurrency: { RUB: 25_000 },
      maturityEvents: handler.getEvents(),
      cashFlowEvents,
      displayCurrency: "USD",
      fxRates: fxAt100,
    });
    expect(usdAt100.totals.byCurrency).toEqual(rubAt90.totals.byCurrency);
    expect(
      usdAt100.openingSnapshot.metrics.inDisplayCurrency.weightedAverageRate,
    ).toBeCloseTo(0.1125, 12);
    expect(usdAt100.totals.inDisplayCurrency.principal).toEqual({
      openingCapital: 4_250,
      netContributions: 600,
      investedCapital: 4_850,
    });
  });
});
