import { computePortfolioMetrics } from "@/features/portfolio/utils/portfolio-metrics";
import { classifyInstrumentLifecycle } from "@/features/portfolio/utils/portfolio-predicates";
import { runPortfolioProjection } from "@/features/projection-engine/engine/portfolio-projection";
import type { CurrencyCode } from "@/models/currency";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import {
  CANONICAL_ANCHOR_DATE,
  CANONICAL_DISPLAY_CURRENCY,
  CANONICAL_FX_RATES,
  CANONICAL_HORIZON_MONTHS,
  createCanonicalPortfolioInstruments,
} from "../../../../tests/fixtures/canonical-portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

describe("classifyInstrumentLifecycle", () => {
  it("classifies planned, matured, and boundary-date active instruments", () => {
    const planned = createTermDeposit({
      id: "planned",
      startDate: "2026-10-02",
      balanceAnchorDate: "2026-10-02",
      maturityDate: "2027-04-02",
    });
    const matured = createTermDeposit({
      id: "matured",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-09-30",
    });
    const maturingOnAnchor = createTermDeposit({
      id: "maturing-on-anchor",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-10-01",
    });
    const savings = createSavingsAccount({
      id: "savings",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });

    expect(classifyInstrumentLifecycle(planned, "2026-10-01")).toBe("planned");
    expect(classifyInstrumentLifecycle(matured, "2026-10-01")).toBe("matured");
    expect(classifyInstrumentLifecycle(maturingOnAnchor, "2026-10-01")).toBe(
      "active",
    );
    expect(classifyInstrumentLifecycle(savings, "2026-10-01")).toBe("active");
  });
});

const runMetrics = (
  snapshot: PortfolioSnapshot,
  displayCurrency: CurrencyCode,
) => {
  const projection = runPortfolioProjection({
    instruments: snapshot.instruments,
    cashFlowRules: snapshot.cashFlowRules,
    calculationAnchorDate: snapshot.calculationAnchorDate,
    horizonMonths: snapshot.horizonMonths,
    displayCurrency,
    fxRates: CANONICAL_FX_RATES,
  });
  return computePortfolioMetrics(projection, snapshot);
};

describe("computePortfolioMetrics", () => {
  it("computes multi-currency canonical portfolio metrics in RUB and USD", () => {
    const snapshot: PortfolioSnapshot = {
      instruments: createCanonicalPortfolioInstruments(),
      cashFlowRules: [],
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      horizonMonths: CANONICAL_HORIZON_MONTHS,
    };

    const rubMetrics = runMetrics(snapshot, CANONICAL_DISPLAY_CURRENCY);

    expect(rubMetrics.summary.displayCurrency).toBe("RUB");
    expect(rubMetrics.summary.calculationAnchorDate).toBe(
      CANONICAL_ANCHOR_DATE,
    );
    expect(rubMetrics.summary.totalActiveCapital).toBe(4_500_000);
    expect(rubMetrics.summary.monthlyPassiveIncome).toBe(44_445.83);
    expect(rubMetrics.summary.weightedNominalRate).toBeCloseTo(
      533_350 / 4_500_000,
      10,
    );
    expect(rubMetrics.summary.idleCapital).toBe(0);
    expect(rubMetrics.counts).toEqual({
      active: 6,
      planned: 1,
      matured: 0,
    });

    expect(rubMetrics.summary.perCurrencyRates).toHaveLength(2);
    expect(rubMetrics.summary.perCurrencyRates[0].currency).toBe("RUB");
    expect(rubMetrics.summary.perCurrencyRates[0].totalBalanceNative).toBe(
      4_050_000,
    );
    expect(rubMetrics.summary.perCurrencyRates[0].weightedRate).toBeCloseTo(
      513_100 / 4_050_000,
      10,
    );
    expect(rubMetrics.summary.perCurrencyRates[1]).toEqual({
      currency: "USD",
      totalBalanceNative: 5_000,
      weightedRate: 0.045,
    });

    const bankA = rubMetrics.byInstrumentId.get("bank-a-deposit");
    expect(bankA).toBeDefined();
    expect(bankA?.lifecycle).toBe("active");
    expect(bankA?.openingBalanceNative).toBe(1_000_000);
    expect(bankA?.openingBalanceDisplay).toBe(1_000_000);
    expect(bankA?.monthlyYieldNative).toBe(10_416.67);
    expect(bankA?.monthlyYieldDisplay).toBe(10_416.67);
    expect(bankA?.sparklinePoints).toHaveLength(19);
    expect(bankA?.sparklineTrend).toBe("nominal");

    const bankE = rubMetrics.byInstrumentId.get("bank-e-savings");
    expect(bankE?.lifecycle).toBe("active");
    expect(bankE?.monthlyYieldNative).toBe(508.33);
    expect(bankE?.sparklineTrend).toBe("positive");

    const bankCRollover = rubMetrics.byInstrumentId.get(
      "bank-c-rollover-deposit",
    );
    expect(bankCRollover?.lifecycle).toBe("planned");
    expect(bankCRollover?.openingBalanceNative).toBe(0);
    expect(bankCRollover?.openingBalanceDisplay).toBe(0);
    expect(bankCRollover?.monthlyYieldNative).toBe(0);
    expect(bankCRollover?.monthlyYieldDisplay).toBe(0);
    expect(bankCRollover?.sparklineTrend).toBe("nominal");

    const bankF = rubMetrics.byInstrumentId.get("bank-f-usd-deposit");
    expect(bankF?.lifecycle).toBe("active");
    expect(bankF?.openingBalanceNative).toBe(5_000);
    expect(bankF?.openingBalanceDisplay).toBe(450_000);
    expect(bankF?.monthlyYieldNative).toBe(18.75);
    expect(bankF?.monthlyYieldDisplay).toBe(1_687.5);
    expect(bankF?.sparklineTrend).toBe("positive");

    const usdMetrics = runMetrics(snapshot, "USD");
    expect(usdMetrics.summary.totalActiveCapital).toBe(50_000);
    expect(
      usdMetrics.summary.perCurrencyRates.map((item) => item.currency),
    ).toEqual(["USD", "RUB"]);
  });

  it("handles an empty portfolio cleanly", () => {
    const metrics = runMetrics(
      {
        instruments: [],
        cashFlowRules: [],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 12,
      },
      "RUB",
    );

    expect(metrics.summary.totalActiveCapital).toBe(0);
    expect(metrics.summary.monthlyPassiveIncome).toBe(0);
    expect(metrics.summary.weightedNominalRate).toBe(0);
    expect(metrics.summary.perCurrencyRates).toEqual([]);
    expect(metrics.summary.idleCapital).toBe(0);
    expect(metrics.counts).toEqual({
      active: 0,
      planned: 0,
      matured: 0,
    });
    expect(metrics.byInstrumentId.size).toBe(0);
  });

  it("distinguishes matured deposits from deposits maturing on calculationAnchorDate", () => {
    const maturedDeposit = createTermDeposit({
      id: "matured-dep",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-09-30",
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "withdraw" },
    });
    const maturingToday = createTermDeposit({
      id: "today-dep",
      balance: 200_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-10-01",
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "withdraw" },
    });

    const metrics = runMetrics(
      {
        instruments: [maturedDeposit, maturingToday],
        cashFlowRules: [],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 6,
      },
      "RUB",
    );

    expect(metrics.counts.active).toBe(1);
    expect(metrics.counts.matured).toBe(1);
    expect(metrics.summary.totalActiveCapital).toBe(200_000);
    expect(metrics.summary.idleCapital).toBe(100_000);
    expect(metrics.summary.monthlyPassiveIncome).toBe(2_000);

    const maturedSummary = metrics.byInstrumentId.get("matured-dep");
    expect(maturedSummary?.lifecycle).toBe("matured");
    expect(maturedSummary?.monthlyYieldNative).toBe(0);
    expect(maturedSummary?.monthlyYieldDisplay).toBe(0);
    expect(maturedSummary?.sparklineTrend).toBe("nominal");

    const todaySummary = metrics.byInstrumentId.get("today-dep");
    expect(todaySummary?.lifecycle).toBe("active");
    expect(todaySummary?.monthlyYieldNative).toBe(2_000);
    expect(todaySummary?.sparklineTrend).toBe("nominal");
  });

  it("classifies sparklineTrend as positive, nominal, or negative accurately", () => {
    const compoundingDeposit = createTermDeposit({
      id: "compounding",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-06-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "capitalize" },
      maturityAction: { kind: "withdraw" },
    });
    const steadyMaturingDeposit = createTermDeposit({
      id: "steady-maturing",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-01-15",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "withdraw" },
    });
    const zeroBalanceSavings = createSavingsAccount({
      id: "zero-savings",
      balance: 0,
      annualRate: 0.1,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    const decliningSavings = createSavingsAccount({
      id: "declining-savings",
      balance: 100_000,
      annualRate: 0.05,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      interestRouting: { kind: "withdraw" },
    });

    const metrics = runMetrics(
      {
        instruments: [
          compoundingDeposit,
          steadyMaturingDeposit,
          zeroBalanceSavings,
          decliningSavings,
        ],
        cashFlowRules: [
          {
            id: "outflow-1",
            direction: "withdrawal",
            targetInstrumentId: "declining-savings",
            amount: 10_000,
            schedule: {
              kind: "recurring",
              cadence: "monthly",
              startDate: "2026-10-01",
              endDate: "2027-03-01",
              dayOfMonth: 15,
            },
          },
        ],
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 6,
      },
      "RUB",
    );

    expect(metrics.byInstrumentId.get("compounding")?.sparklineTrend).toBe(
      "positive",
    );
    expect(metrics.byInstrumentId.get("steady-maturing")?.sparklineTrend).toBe(
      "nominal",
    );
    expect(
      metrics.byInstrumentId.get("steady-maturing")?.sparklinePoints.at(-1),
    ).toBe(0);
    expect(metrics.byInstrumentId.get("zero-savings")?.sparklineTrend).toBe(
      "nominal",
    );
    expect(
      metrics.byInstrumentId.get("declining-savings")?.sparklineTrend,
    ).toBe("negative");
  });
});
