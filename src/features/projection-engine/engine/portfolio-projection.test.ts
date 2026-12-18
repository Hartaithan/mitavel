import { DEFAULT_FX_RATES } from "@/constants/currencies";
import {
  PROJECTION_ENGINE_VERSION,
  runNativePortfolioProjection,
  runPortfolioProjection,
} from "@/features/projection-engine/engine/portfolio-projection";
import type { DisplayConfigInput } from "@/features/projection-engine/engine/portfolio-validation";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type {
  NativePortfolioProjectionInput,
  PortfolioProjectionInput,
} from "@/features/projection-engine/models/portfolio-projection";
import { attachDisplayCurrencyAggregation } from "@/features/projection-engine/utils/portfolio-aggregation";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import { roundToCurrencyMinorUnits } from "@/utils/currency";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

describe("runPortfolioProjection", () => {
  it("handles rollover with opening addition, principal transfer, and default withdraw preserving totalCapital", () => {
    const depRollover = createTermDeposit({
      id: "dep-rollover",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-02-01",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "rollover", targetInstrumentId: "dep-next" },
    });
    const depNext = createTermDeposit({
      id: "dep-next",
      balance: 25_000,
      annualRate: 0.1,
      startDate: "2026-02-01",
      balanceAnchorDate: "2026-02-01",
      maturityDate: "2026-05-01",
      payoutSchedule: { kind: "at_maturity" },
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
      interestRouting: { kind: "withdraw" },
    });
    const depTransfer = createTermDeposit({
      id: "dep-transfer",
      balance: 40_000,
      annualRate: 0.09,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-02-15",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-target" },
    });
    const depWithdraw = createTermDeposit({
      id: "dep-withdraw",
      balance: 60_000,
      annualRate: 0.08,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-02-20",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
    });
    const savTarget = createSavingsAccount({
      id: "sav-target",
      balance: 10_000,
      annualRate: 0.06,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });

    const result = runPortfolioProjection({
      instruments: [depRollover, depNext, depTransfer, depWithdraw, savTarget],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 2,
    });

    expect(result.warnings).toEqual([]);
    expect(result.openingSnapshot.metrics.inDisplayCurrency.activeBalance).toBe(
      210_000,
    );
    expect(result.openingSnapshot.metrics.inDisplayCurrency.totalCapital).toBe(
      210_000,
    );

    expect(result.events.maturities).toEqual([
      {
        date: "2026-02-01",
        sourceInstrumentId: "dep-rollover",
        currency: "RUB",
        actionKind: "rollover",
        outcome: "rollover",
        targetInstrumentId: "dep-next",
        totalPrincipal: 100_000,
        movedAmount: 100_000,
        withdrawnAmount: 0,
      },
      {
        date: "2026-02-15",
        sourceInstrumentId: "dep-transfer",
        currency: "RUB",
        actionKind: "transfer",
        outcome: "transfer",
        targetInstrumentId: "sav-target",
        totalPrincipal: 40_000,
        movedAmount: 40_000,
        withdrawnAmount: 0,
      },
      {
        date: "2026-02-20",
        sourceInstrumentId: "dep-withdraw",
        currency: "RUB",
        actionKind: "withdraw",
        outcome: "withdraw",
        totalPrincipal: 60_000,
        movedAmount: 0,
        withdrawnAmount: 60_000,
      },
    ]);

    const finalById = new Map(
      result.instruments.map((inst) => [inst.id, inst]),
    );
    // dep-next receives 100_000 rollover onto its 25_000 opening addition and accrues 27 days (Feb 2..28)
    expect(finalById.get("dep-next")).toMatchObject({
      status: "active",
      balance: 125_000,
    });
    expect(finalById.get("dep-next")?.totalAccrued).toBeCloseTo(
      (125_000 * 0.1 * 27) / 365,
      10,
    );
    expect(finalById.get("sav-target")?.balance).toBe(50_000);
    expect(finalById.get("dep-rollover")?.balance).toBe(0);
    expect(finalById.get("dep-transfer")?.balance).toBe(0);
    expect(finalById.get("dep-withdraw")?.balance).toBe(0);

    // totalCapital remains 235_000 (210_000 opening + 25_000 opening addition on dep-next)
    expect(result.totals.inDisplayCurrency.endingCapital).toEqual({
      active: 175_000,
      idle: 60_000,
      total: 235_000,
    });
    expect(result.totals.inDisplayCurrency.maturities).toEqual({
      rolledOver: 100_000,
      transferred: 40_000,
      withdrawn: 60_000,
    });
  });

  it("tracks min_monthly_balance across Phase 4 maturity transfer on the 1st, Phase 5 contribution on the 10th, and withdrawal on the 20th", () => {
    const baseSav = createSavingsAccount({
      id: "sav-min",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const maturingDeposit = createTermDeposit({
      id: "dep-mat",
      balance: 50_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-02-01",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-min" },
    });
    const contribRule: CashFlowRule = {
      id: "cf-contrib",
      direction: "contribution",
      targetInstrumentId: "sav-min",
      amount: 30_000,
      schedule: { kind: "one_off", date: "2026-02-10" },
    };
    const withdrawRule: CashFlowRule = {
      id: "cf-withdraw",
      direction: "withdrawal",
      targetInstrumentId: "sav-min",
      amount: 110_000,
      schedule: { kind: "one_off", date: "2026-02-20" },
    };

    const withoutWithdrawal = runPortfolioProjection({
      instruments: [baseSav, maturingDeposit],
      cashFlowRules: [contribRule],
      calculationAnchorDate: "2026-02-01",
      horizonMonths: 2,
    });
    const marchPayoutWithoutWithdrawal = withoutWithdrawal.events.payouts.find(
      (event) =>
        event.sourceInstrumentId === "sav-min" && event.date === "2026-03-01",
    );
    // 1st-of-month Phase 4 transfer (+50k) and 10th Phase 5 contribution (+30k) do not raise minBalance above 100k
    expect(marchPayoutWithoutWithdrawal?.amount).toBe(
      roundToCurrencyMinorUnits((100_000 * 0.12 * 28) / 365, "RUB"),
    );

    const withWithdrawal = runPortfolioProjection({
      instruments: [baseSav, maturingDeposit],
      cashFlowRules: [contribRule, withdrawRule],
      calculationAnchorDate: "2026-02-01",
      horizonMonths: 2,
    });
    const marchPayoutWithWithdrawal = withWithdrawal.events.payouts.find(
      (event) =>
        event.sourceInstrumentId === "sav-min" && event.date === "2026-03-01",
    );
    // 20th Phase 5 withdrawal (-110k from 180k -> 70k) lowers minBalance for all 28 days of Feb
    expect(marchPayoutWithWithdrawal?.amount).toBe(
      roundToCurrencyMinorUnits((70_000 * 0.12 * 28) / 365, "RUB"),
    );
  });

  it("handles pre-anchor matured deposits as idle capital without running maturityAction", () => {
    const preAnchorMatured = createTermDeposit({
      id: "dep-old",
      balance: 80_000,
      annualRate: 0.15,
      startDate: "2025-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2025-12-01",
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-1" },
    });
    const sav = createSavingsAccount({
      id: "sav-1",
      balance: 20_000,
      annualRate: 0.1,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
    });

    const result = runPortfolioProjection({
      instruments: [preAnchorMatured, sav],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 1,
    });

    expect(result.events.maturities).toEqual([]);
    expect(result.openingSnapshot.metrics.inDisplayCurrency.activeBalance).toBe(
      20_000,
    );
    expect(
      result.openingSnapshot.metrics.inDisplayCurrency.cumulativeIdleCapital,
    ).toBe(80_000);
    expect(result.openingSnapshot.metrics.inDisplayCurrency.totalCapital).toBe(
      100_000,
    );
    expect(result.totals.inDisplayCurrency.endingCapital.idle).toBe(80_000);
    expect(result.warnings).toEqual([
      {
        code: "matured_before_anchor_with_balance",
        date: "2026-01-01",
        sourceInstrumentId: "dep-old",
        balance: 80_000,
        currency: "RUB",
        message:
          'Term deposit "dep-old" matured on 2025-12-01 before anchor 2026-01-01 with balance 80000 RUB.',
      },
    ]);
  });

  it("isolates roll-forward balances, skips historical one-offs, and suppresses roll-forward events and warnings", () => {
    const sav = createSavingsAccount({
      id: "sav-rf",
      balance: 100_000,
      annualRate: 0.1,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-02-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "missing-inst" },
    });
    const depPreAnchor = createTermDeposit({
      id: "dep-rf-matured",
      balance: 50_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-02-01",
      maturityDate: "2026-02-15",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "rollover", targetInstrumentId: "dep-rf-next" },
    });
    const depSuccessor = createTermDeposit({
      id: "dep-rf-next",
      balance: 10_000,
      annualRate: 0.11,
      startDate: "2026-02-15",
      balanceAnchorDate: "2026-02-15",
      maturityDate: "2026-06-01",
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
    });
    const futureActiveAtAnchor = createSavingsAccount({
      id: "sav-anchor-start",
      balance: 30_000,
      annualRate: 0.08,
      startDate: "2026-03-01",
      balanceAnchorDate: "2026-03-01",
    });

    const cashFlowRules: readonly CashFlowRule[] = [
      // historical one_off before balanceAnchorDate is silently skipped
      {
        id: "cf-historical-one-off",
        direction: "contribution",
        targetInstrumentId: "sav-rf",
        amount: 25_000,
        schedule: { kind: "one_off", date: "2026-01-15" },
      },
      // roll-forward contribution on 2026-02-10 (>= balanceAnchorDate) applies into openingSnapshot without event
      {
        id: "cf-rf-contrib",
        direction: "contribution",
        targetInstrumentId: "sav-rf",
        amount: 20_000,
        schedule: { kind: "one_off", date: "2026-02-10" },
      },
      // in-window contribution on 2026-03-10 emits event
      {
        id: "cf-window-contrib",
        direction: "contribution",
        targetInstrumentId: "sav-rf",
        amount: 5_000,
        schedule: { kind: "one_off", date: "2026-03-10" },
      },
    ];

    const result = runPortfolioProjection({
      instruments: [sav, depPreAnchor, depSuccessor, futureActiveAtAnchor],
      cashFlowRules,
      calculationAnchorDate: "2026-03-01",
      horizonMonths: 1,
    });

    const openingById = new Map(
      result.openingSnapshot.instruments.map((inst) => [inst.id, inst]),
    );

    // sav-rf received 20_000 roll-forward contribution (not 25_000 historical one-off)
    expect(openingById.get("sav-rf")).toMatchObject({
      status: "active",
      balance: 120_000,
    });
    // dep-rf-matured rolled over during roll-forward: balance is 0, no matured_before_anchor_with_balance
    expect(openingById.get("dep-rf-matured")).toMatchObject({
      status: "matured",
      balance: 0,
    });
    expect(openingById.get("dep-rf-next")).toMatchObject({
      status: "active",
      balance: 60_000,
    });
    // sav-anchor-start starts on calculationAnchorDate and is active in openingSnapshot
    expect(openingById.get("sav-anchor-start")).toMatchObject({
      status: "active",
      balance: 30_000,
    });

    // no roll-forward maturity events, payout events, cash-flow events, or warnings leak
    expect(result.events.maturities).toEqual([]);
    expect(result.events.cashFlows).toEqual([
      {
        date: "2026-03-10",
        ruleId: "cf-window-contrib",
        targetInstrumentId: "sav-rf",
        direction: "contribution",
        currency: "RUB",
        requestedAmount: 5_000,
        appliedAmount: 5_000,
      },
    ]);
    for (const payout of result.events.payouts) {
      expect(payout.date >= "2026-03-01").toBe(true);
    }
    for (const warning of result.warnings) {
      expect(warning.date >= "2026-03-01").toBe(true);
      expect(warning.code).not.toBe("matured_before_anchor_with_balance");
    }
  });

  it("updates only inDisplayCurrency when switching displayCurrency and fxRates while keeping native byCurrency identical", () => {
    const rubDep = createTermDeposit({
      id: "dep-rub",
      currency: "RUB",
      balance: 90_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2027-01-01",
    });
    const usdDep = createTermDeposit({
      id: "dep-usd",
      currency: "USD",
      balance: 1_000,
      annualRate: 0.05,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2027-01-01",
    });

    const rubResult = runPortfolioProjection({
      instruments: [rubDep, usdDep],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 1,
    });

    const customFxRates: FxRateTable = {
      baseCurrency: "USD",
      rates: { USD: 1, RUB: 100 },
    };
    const usdResult = runPortfolioProjection({
      instruments: [rubDep, usdDep],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 1,
      displayCurrency: "USD",
      fxRates: customFxRates,
    });

    expect(rubResult.displayCurrency).toBe("RUB");
    expect(rubResult.fxRates).toEqual(DEFAULT_FX_RATES);
    expect(usdResult.displayCurrency).toBe("USD");
    expect(usdResult.fxRates).toEqual(customFxRates);

    expect(usdResult.openingSnapshot.metrics.byCurrency).toEqual(
      rubResult.openingSnapshot.metrics.byCurrency,
    );
    expect(usdResult.monthlySnapshots.map((s) => s.metrics.byCurrency)).toEqual(
      rubResult.monthlySnapshots.map((s) => s.metrics.byCurrency),
    );
    expect(usdResult.totals.byCurrency).toEqual(rubResult.totals.byCurrency);

    expect(
      rubResult.openingSnapshot.metrics.inDisplayCurrency.totalCapital,
    ).toBe(180_000);
    expect(
      usdResult.openingSnapshot.metrics.inDisplayCurrency.totalCapital,
    ).toBe(1_900);
  });

  it("passes through optional Phase 6 onTaxAndExpenseOutflow on roll-forward and in-window days", () => {
    const visitedDates: CalendarDate[] = [];
    const sav = createSavingsAccount({
      id: "sav-tax",
      balance: 50_000,
      annualRate: 0.1,
      startDate: "2026-01-30",
      balanceAnchorDate: "2026-01-30",
    });

    const result = runPortfolioProjection({
      instruments: [sav],
      calculationAnchorDate: "2026-02-01",
      horizonMonths: 1,
      onTaxAndExpenseOutflow: (context) => {
        visitedDates.push(context.date);
        // debit on lastRollForwardDate (2026-01-31) and in-window (2026-02-15)
        if (context.date === "2026-01-31") {
          context.debitBalance("sav-tax", 5_000);
        }
        if (context.date === "2026-02-15") {
          context.debitBalance("sav-tax", 3_000);
        }
      },
    });

    expect(visitedDates[0]).toBe("2026-01-30");
    expect(visitedDates[visitedDates.length - 1]).toBe("2026-02-28");
    // openingSnapshot reflects the 5_000 outflow on lastRollForwardDate
    expect(result.openingSnapshot.instruments[0]?.balance).toBe(45_000);
    expect(result.openingSnapshot.metrics.inDisplayCurrency.activeBalance).toBe(
      45_000,
    );
    // final balance reflects both roll-forward (5_000) and in-window (3_000) outflows plus Feb 1 payout
    expect(result.instruments[0]?.balance).toBeLessThan(45_000);
  });

  it("produces deeply equal results regardless of input instrument and rule order", () => {
    const instruments: readonly ProjectionInstrument[] = [
      createTermDeposit({
        id: "dep-c",
        currency: "USD",
        balance: 2_000,
        annualRate: 0.05,
        startDate: "2026-01-01",
        balanceAnchorDate: "2026-01-01",
        maturityDate: "2026-02-10",
        maturityAction: { kind: "rollover", targetInstrumentId: "missing-dep" },
      }),
      createTermDeposit({
        id: "dep-a",
        currency: "RUB",
        balance: 100_000,
        annualRate: 0.12,
        startDate: "2025-01-01",
        balanceAnchorDate: "2026-01-01",
        maturityDate: "2025-12-15",
      }),
      createSavingsAccount({
        id: "sav-b",
        currency: "RUB",
        balance: 40_000,
        annualRate: 0.08,
        startDate: "2026-01-01",
        balanceAnchorDate: "2026-01-01",
        payoutSchedule: { kind: "last_day_of_month" },
        interestRouting: { kind: "transfer", targetInstrumentId: "dep-a" },
      }),
      createTermDeposit({
        id: "dep-d",
        currency: "RUB",
        balance: 70_000,
        annualRate: 0.11,
        startDate: "2026-01-01",
        balanceAnchorDate: "2026-01-01",
        maturityDate: "2026-02-10",
        maturityAction: {
          kind: "rollover",
          targetInstrumentId: "sav-b",
          amount: 99_000,
        },
      }),
    ];

    const rules: readonly CashFlowRule[] = [
      {
        id: "rule-2",
        direction: "withdrawal",
        targetInstrumentId: "sav-b",
        amount: 200_000,
        schedule: { kind: "one_off", date: "2026-02-10" },
      },
      {
        id: "rule-1",
        direction: "contribution",
        targetInstrumentId: "dep-d",
        amount: 5_000,
        schedule: { kind: "one_off", date: "2026-01-15" },
      },
    ];

    const forward = runPortfolioProjection({
      instruments,
      cashFlowRules: rules,
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 2,
    });
    const reversed = runPortfolioProjection({
      instruments: [...instruments].reverse(),
      cashFlowRules: [...rules].reverse(),
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 2,
    });

    expect(reversed).toEqual(forward);
    expect(forward.warnings.length).toBeGreaterThan(0);
  });

  it("throws RangeError on invalid top-level inputs, displayCurrency, fxRates, maturityAction, and cashFlowRules", () => {
    expect(() =>
      runPortfolioProjection(null as unknown as PortfolioProjectionInput),
    ).toThrow(RangeError);

    expect(() =>
      runPortfolioProjection({
        instruments: "bad" as unknown as readonly ProjectionInstrument[],
        calculationAnchorDate: "2026-01-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runPortfolioProjection({
        instruments: [],
        calculationAnchorDate: "2026-01-01",
        horizonMonths: 1,
        displayCurrency: "EUR" as unknown as CurrencyCode,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runPortfolioProjection({
        instruments: [],
        calculationAnchorDate: "2026-01-01",
        horizonMonths: 1,
        fxRates: {
          baseCurrency: "USD",
          rates: { USD: 1, RUB: 0 },
        },
      }),
    ).toThrow(RangeError);

    expect(() =>
      runPortfolioProjection({
        instruments: [
          createTermDeposit({
            id: "bad-maturity",
            maturityAction: {
              kind: "rollover",
              targetInstrumentId: "dep-next",
              amount: -10,
            },
          }),
        ],
        calculationAnchorDate: "2026-01-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);

    expect(() =>
      runPortfolioProjection({
        instruments: [createSavingsAccount({ id: "sav-1" })],
        cashFlowRules: [
          {
            id: "bad-rule",
            direction: "contribution",
            targetInstrumentId: "sav-1",
            amount: 0,
            schedule: { kind: "one_off", date: "2026-01-10" },
          },
        ],
        calculationAnchorDate: "2026-01-01",
        horizonMonths: 1,
      }),
    ).toThrow(RangeError);
  });
});

describe("runNativePortfolioProjection", () => {
  it("exports PROJECTION_ENGINE_VERSION as a positive safe integer", () => {
    expect(Number.isSafeInteger(PROJECTION_ENGINE_VERSION)).toBe(true);
    expect(PROJECTION_ENGINE_VERSION).toBeGreaterThan(0);
  });

  it("runs without displayCurrency or fxRates and returns native snapshots, totals, events, and warnings", () => {
    const depPreAnchor = createTermDeposit({
      id: "dep-old",
      currency: "USD",
      balance: 1_500,
      annualRate: 0.04,
      startDate: "2025-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2025-12-01",
    });
    const savRub = createSavingsAccount({
      id: "sav-rub",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      payoutSchedule: { kind: "last_day_of_month" },
    });

    const result = runNativePortfolioProjection({
      instruments: [depPreAnchor, savRub],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 2,
    });

    expect(result.currencies).toEqual(["RUB", "USD"]);
    expect(result.openingSnapshot.metricsByCurrency.RUB?.activeBalance).toBe(
      50_000,
    );
    expect(
      result.openingSnapshot.metricsByCurrency.USD?.cumulativeIdleCapital,
    ).toBe(1_500);
    expect(result.monthlySnapshots).toHaveLength(2);
    expect(result.monthlySnapshots[0]?.metricsByCurrency.RUB).toBeDefined();
    expect(result.monthlySnapshots[0]?.metricsByCurrency.USD).toBeDefined();
    expect(result.totalsByCurrency.RUB?.endingCapital.active).toBeGreaterThan(
      50_000,
    );
    expect(result.totalsByCurrency.USD?.endingCapital.idle).toBe(1_500);
    expect(result.events.payouts.length).toBeGreaterThan(0);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]?.code).toBe("matured_before_anchor_with_balance");
  });

  it("matches runPortfolioProjection identically when paired with attachDisplayCurrencyAggregation across displayCurrency and fxRates switches", () => {
    const nativeInput: NativePortfolioProjectionInput = {
      instruments: [
        createTermDeposit({
          id: "dep-rub-rollover",
          currency: "RUB",
          balance: 100_000,
          annualRate: 0.12,
          startDate: "2026-01-01",
          balanceAnchorDate: "2026-01-01",
          maturityDate: "2026-02-01",
          payoutSchedule: { kind: "at_maturity" },
          interestRouting: { kind: "withdraw" },
          maturityAction: {
            kind: "rollover",
            targetInstrumentId: "dep-rub-next",
          },
        }),
        createTermDeposit({
          id: "dep-rub-next",
          currency: "RUB",
          balance: 20_000,
          annualRate: 0.1,
          startDate: "2026-02-01",
          balanceAnchorDate: "2026-02-01",
          maturityDate: "2026-06-01",
          capabilities: {
            replenishable: false,
            partialWithdrawalAllowed: false,
          },
          payoutSchedule: { kind: "last_day_of_month" },
          interestRouting: { kind: "capitalize" },
        }),
        createSavingsAccount({
          id: "sav-usd",
          currency: "USD",
          balance: 2_000,
          annualRate: 0.05,
          startDate: "2026-01-01",
          balanceAnchorDate: "2026-01-01",
          payoutSchedule: { kind: "last_day_of_month" },
          interestRouting: { kind: "withdraw" },
        }),
        createTermDeposit({
          id: "dep-usd-matured",
          currency: "USD",
          balance: 500,
          annualRate: 0.04,
          startDate: "2025-01-01",
          balanceAnchorDate: "2026-01-01",
          maturityDate: "2025-12-15",
        }),
      ],
      cashFlowRules: [
        {
          id: "cf-rub-contrib",
          direction: "contribution",
          targetInstrumentId: "dep-rub-rollover",
          amount: 10_000,
          schedule: { kind: "one_off", date: "2026-01-15" },
        },
        {
          id: "cf-usd-withdraw",
          direction: "withdrawal",
          targetInstrumentId: "sav-usd",
          amount: 300,
          schedule: { kind: "one_off", date: "2026-02-10" },
        },
      ],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 3,
    };

    const nativeResult = runNativePortfolioProjection(nativeInput);

    const customFxRates: FxRateTable = {
      baseCurrency: "USD",
      rates: { USD: 1, RUB: 100 },
    };
    const displayConfigs: readonly DisplayConfigInput[] = [
      { displayCurrency: "RUB", fxRates: DEFAULT_FX_RATES },
      { displayCurrency: "USD", fxRates: customFxRates },
    ];

    for (const config of displayConfigs) {
      const displayCurrency = config.displayCurrency ?? "RUB";
      const fxRates = config.fxRates ?? DEFAULT_FX_RATES;
      const fromNative = attachDisplayCurrencyAggregation({
        currencies: nativeResult.currencies,
        openingSnapshot: nativeResult.openingSnapshot,
        monthlySnapshots: nativeResult.monthlySnapshots,
        totalsByCurrency: nativeResult.totalsByCurrency,
        displayCurrency,
        fxRates,
      });
      const fullResult = runPortfolioProjection({
        ...nativeInput,
        displayCurrency,
        fxRates,
      });

      expect(fromNative.openingSnapshot).toEqual(fullResult.openingSnapshot);
      expect(fromNative.monthlySnapshots).toEqual(fullResult.monthlySnapshots);
      expect(fromNative.totals).toEqual(fullResult.totals);
      expect(nativeResult.instruments).toEqual(fullResult.instruments);
      expect(nativeResult.events).toEqual(fullResult.events);
      expect(nativeResult.warnings).toEqual(fullResult.warnings);
    }
  });

  it("preserves native-to-display parity across multi-month roll-forward, empty intermediate month, and min_monthly_balance", () => {
    const nativeInput: NativePortfolioProjectionInput = {
      instruments: [
        createTermDeposit({
          id: "dep-jan",
          currency: "USD",
          balance: 2_000,
          annualRate: 0.06,
          startDate: "2025-11-01",
          balanceAnchorDate: "2025-11-01",
          maturityDate: "2026-01-15",
          payoutSchedule: { kind: "at_maturity" },
          interestRouting: { kind: "withdraw" },
          maturityAction: { kind: "withdraw" },
        }),
        createTermDeposit({
          id: "dep-mar",
          currency: "RUB",
          balance: 100_000,
          annualRate: 0.12,
          startDate: "2025-11-01",
          balanceAnchorDate: "2025-11-01",
          maturityDate: "2026-03-20",
          payoutSchedule: { kind: "at_maturity" },
          interestRouting: { kind: "withdraw" },
          maturityAction: {
            kind: "transfer",
            targetInstrumentId: "sav-min-rf",
          },
        }),
        createSavingsAccount({
          id: "sav-min-rf",
          currency: "RUB",
          balance: 0,
          annualRate: 0.1,
          startDate: "2025-11-01",
          balanceAnchorDate: "2025-11-01",
          accrualBasis: "min_monthly_balance",
          payoutSchedule: { kind: "first_day_of_month" },
          interestRouting: { kind: "capitalize" },
        }),
      ],
      cashFlowRules: [
        {
          id: "cf-min-topup",
          direction: "contribution",
          targetInstrumentId: "sav-min-rf",
          amount: 50_000,
          schedule: { kind: "one_off", date: "2026-02-20" },
        },
      ],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 4,
    };

    const nativeResult = runNativePortfolioProjection(nativeInput);
    const fullResult = runPortfolioProjection({
      ...nativeInput,
      displayCurrency: "USD",
      fxRates: DEFAULT_FX_RATES,
    });
    const fromNativeWithoutCurrencies = attachDisplayCurrencyAggregation({
      openingSnapshot: nativeResult.openingSnapshot,
      monthlySnapshots: nativeResult.monthlySnapshots,
      totalsByCurrency: nativeResult.totalsByCurrency,
      displayCurrency: "USD",
      fxRates: DEFAULT_FX_RATES,
    });

    expect(nativeResult.monthlySnapshots.map((s) => s.monthKey)).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
    ]);
    expect(
      nativeResult.events.payouts.some((p) => p.date.startsWith("2026-02")),
    ).toBe(false);
    expect(
      nativeResult.events.maturities.some((m) => m.date.startsWith("2026-02")),
    ).toBe(false);
    expect(
      nativeResult.events.payouts.some(
        (p) => p.sourceInstrumentId === "sav-min-rf" && p.date === "2026-04-01",
      ),
    ).toBe(true);

    expect(fromNativeWithoutCurrencies.openingSnapshot).toEqual(
      fullResult.openingSnapshot,
    );
    expect(fromNativeWithoutCurrencies.monthlySnapshots).toEqual(
      fullResult.monthlySnapshots,
    );
    expect(fromNativeWithoutCurrencies.totals).toEqual(fullResult.totals);
  });

  it("preserves native-to-display parity for mid-month anchor with partial final month and intra-month payouts", () => {
    const nativeInput: NativePortfolioProjectionInput = {
      instruments: [
        createTermDeposit({
          id: "dep-intra",
          currency: "RUB",
          balance: 120_000,
          annualRate: 0.12,
          startDate: "2026-01-01",
          balanceAnchorDate: "2026-01-01",
          maturityDate: "2026-06-01",
          payoutSchedule: { kind: "day_of_month", day: 10 },
          interestRouting: { kind: "withdraw" },
        }),
        createSavingsAccount({
          id: "sav-usd-min",
          currency: "USD",
          balance: 3_650,
          annualRate: 0.1,
          startDate: "2026-01-01",
          balanceAnchorDate: "2026-01-01",
          accrualBasis: "min_monthly_balance",
          payoutSchedule: { kind: "first_day_of_month" },
          interestRouting: { kind: "withdraw" },
        }),
      ],
      calculationAnchorDate: "2026-01-15",
      horizonMonths: 2,
    };

    const nativeResult = runNativePortfolioProjection(nativeInput);
    const fullResult = runPortfolioProjection({
      ...nativeInput,
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });
    const fromNative = attachDisplayCurrencyAggregation({
      currencies: nativeResult.currencies,
      openingSnapshot: nativeResult.openingSnapshot,
      monthlySnapshots: nativeResult.monthlySnapshots,
      totalsByCurrency: nativeResult.totalsByCurrency,
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    expect(fullResult.endDate).toBe("2026-03-15");
    expect(fullResult.monthlySnapshots.map((s) => s.date)).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-14",
    ]);
    const marSnapshot = fullResult.monthlySnapshots[2];
    expect(
      marSnapshot?.metrics.byCurrency.RUB?.monthlyPaidInterest,
    ).toBeGreaterThan(0);
    expect(
      marSnapshot?.metrics.byCurrency.RUB?.cumulativeInterestWithdrawn,
    ).toBeGreaterThan(0);

    expect(fromNative.openingSnapshot).toEqual(fullResult.openingSnapshot);
    expect(fromNative.monthlySnapshots).toEqual(fullResult.monthlySnapshots);
    expect(fromNative.totals).toEqual(fullResult.totals);
  });

  it("clamps day_of_month 29/30/31 in February for both non-leap 2026 and leap 2028 with parity", () => {
    const buildFebInput = (year: number): NativePortfolioProjectionInput => ({
      instruments: [29, 30, 31].map((day) =>
        createSavingsAccount({
          id: `sav-dom-${day}`,
          currency: day === 31 ? "USD" : "RUB",
          balance: day === 31 ? 2_000 : 100_000,
          annualRate: 0.12,
          startDate: `${year}-02-01` as CalendarDate,
          balanceAnchorDate: `${year}-02-01` as CalendarDate,
          payoutSchedule: { kind: "day_of_month", day },
          interestRouting: { kind: "withdraw" },
        }),
      ),
      calculationAnchorDate: `${year}-02-01` as CalendarDate,
      horizonMonths: 1,
    });

    const nonLeapNative = runNativePortfolioProjection(buildFebInput(2026));
    const nonLeapFull = runPortfolioProjection({
      ...buildFebInput(2026),
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });
    const nonLeapAttached = attachDisplayCurrencyAggregation({
      ...nonLeapNative,
      displayCurrency: "RUB",
      fxRates: DEFAULT_FX_RATES,
    });

    expect(nonLeapFull.events.payouts.map((p) => p.date)).toEqual([
      "2026-02-28",
      "2026-02-28",
      "2026-02-28",
    ]);
    expect(nonLeapAttached.openingSnapshot).toEqual(
      nonLeapFull.openingSnapshot,
    );
    expect(nonLeapAttached.monthlySnapshots).toEqual(
      nonLeapFull.monthlySnapshots,
    );
    expect(nonLeapAttached.totals).toEqual(nonLeapFull.totals);

    const leapNative = runNativePortfolioProjection(buildFebInput(2028));
    const leapFull = runPortfolioProjection({
      ...buildFebInput(2028),
      displayCurrency: "USD",
      fxRates: DEFAULT_FX_RATES,
    });
    const leapAttached = attachDisplayCurrencyAggregation({
      ...leapNative,
      displayCurrency: "USD",
      fxRates: DEFAULT_FX_RATES,
    });

    expect(leapFull.events.payouts.map((p) => p.date)).toEqual([
      "2028-02-29",
      "2028-02-29",
      "2028-02-29",
    ]);
    expect(leapAttached.openingSnapshot).toEqual(leapFull.openingSnapshot);
    expect(leapAttached.monthlySnapshots).toEqual(leapFull.monthlySnapshots);
    expect(leapAttached.totals).toEqual(leapFull.totals);
  });

  it("throws RangeError on invalid displayCurrency or fxRates in attachDisplayCurrencyAggregation and fails fast in runPortfolioProjection", () => {
    const nativeResult = runNativePortfolioProjection({
      instruments: [createSavingsAccount({ id: "sav-neg" })],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 1,
    });

    expect(() =>
      attachDisplayCurrencyAggregation({
        ...nativeResult,
        displayCurrency: "EUR" as unknown as CurrencyCode,
        fxRates: DEFAULT_FX_RATES,
      }),
    ).toThrow(/displayCurrency/);

    expect(() =>
      attachDisplayCurrencyAggregation({
        ...nativeResult,
        displayCurrency: "RUB",
        fxRates: {
          baseCurrency: "USD",
          rates: { USD: 1, RUB: 0 },
        },
      }),
    ).toThrow(RangeError);

    expect(() =>
      runPortfolioProjection({
        instruments: "bad" as unknown as readonly ProjectionInstrument[],
        calculationAnchorDate: "2026-01-01",
        horizonMonths: 1,
        displayCurrency: "EUR" as unknown as CurrencyCode,
      }),
    ).toThrow(/displayCurrency/);

    expect(() =>
      runPortfolioProjection({
        instruments: "bad" as unknown as readonly ProjectionInstrument[],
        calculationAnchorDate: "2026-01-01",
        horizonMonths: 1,
        fxRates: {
          baseCurrency: "USD",
          rates: { USD: 1, RUB: 0 },
        },
      }),
    ).toThrow(/FX rate/i);

    expect(() =>
      runPortfolioProjection({
        instruments: "bad" as unknown as readonly ProjectionInstrument[],
        calculationAnchorDate: "invalid-date" as CalendarDate,
        horizonMonths: 1,
        displayCurrency: "EUR" as unknown as CurrencyCode,
      }),
    ).toThrow(/calculationAnchorDate/);
  });
});
