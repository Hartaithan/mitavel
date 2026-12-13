import { DEFAULT_FX_RATES } from "@/constants/currencies";
import { runPortfolioProjection } from "@/features/projection-engine/engine/portfolio-projection";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type { PortfolioProjectionInput } from "@/features/projection-engine/models/portfolio-projection";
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
