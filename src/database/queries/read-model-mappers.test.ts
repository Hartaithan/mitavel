import {
  aggregatePortfolioSummary,
  type RawSummaryRow,
} from "@/database/queries/read-model-mappers";

describe("aggregatePortfolioSummary activeCapitalShare", () => {
  it("emits no per-currency shares when active balances are empty or zero", () => {
    const empty = aggregatePortfolioSummary("RUB", []);
    expect(empty.totalActiveCapital).toBe(0);
    expect(empty.perCurrencyRates).toEqual([]);

    const idleOnlyRows: readonly RawSummaryRow[] = [
      {
        currency: "RUB",
        activeBalance: 0,
        idleCapital: 250_000,
        monthlyRunRate: 0,
        weightedRate: 0,
        toDisplayMultiplier: 1,
      },
      {
        currency: "USD",
        activeBalance: 0,
        idleCapital: 500,
        monthlyRunRate: 0,
        weightedRate: 0,
        toDisplayMultiplier: 90,
      },
    ];
    const idleOnly = aggregatePortfolioSummary("RUB", idleOnlyRows);
    expect(idleOnly.totalActiveCapital).toBe(0);
    expect(idleOnly.idleCapital).toBe(295_000);
    expect(idleOnly.perCurrencyRates).toEqual([]);
  });

  it("attributes 100% share to a single positive active currency", () => {
    const rows: readonly RawSummaryRow[] = [
      {
        currency: "USD",
        activeBalance: 5_000,
        idleCapital: 0,
        monthlyRunRate: 20,
        weightedRate: 0.048,
        toDisplayMultiplier: 90,
      },
      {
        currency: "RUB",
        activeBalance: 0,
        idleCapital: 100_000,
        monthlyRunRate: 0,
        weightedRate: 0,
        toDisplayMultiplier: 1,
      },
    ];
    const summary = aggregatePortfolioSummary("RUB", rows);
    expect(summary.totalActiveCapital).toBe(450_000);
    expect(summary.perCurrencyRates).toEqual([
      {
        currency: "USD",
        weightedRate: 0.048,
        totalBalanceNative: 5_000,
        activeCapitalShare: 1,
      },
    ]);
  });

  it("computes 50/50 at 90 RUB/USD and 60/40 at 60 RUB/USD independently of display currency", () => {
    const rubAt90 = aggregatePortfolioSummary("RUB", [
      {
        currency: "RUB",
        activeBalance: 90_000,
        idleCapital: 10_000,
        monthlyRunRate: 1_000,
        weightedRate: 0.14,
        toDisplayMultiplier: 1,
      },
      {
        currency: "USD",
        activeBalance: 1_000,
        idleCapital: 200,
        monthlyRunRate: 4,
        weightedRate: 0.04,
        toDisplayMultiplier: 90,
      },
    ]);
    expect(rubAt90.perCurrencyRates).toEqual([
      {
        currency: "RUB",
        weightedRate: 0.14,
        totalBalanceNative: 90_000,
        activeCapitalShare: 0.5,
      },
      {
        currency: "USD",
        weightedRate: 0.04,
        totalBalanceNative: 1_000,
        activeCapitalShare: 0.5,
      },
    ]);

    const usdAt90 = aggregatePortfolioSummary("USD", [
      {
        currency: "RUB",
        activeBalance: 90_000,
        idleCapital: 10_000,
        monthlyRunRate: 1_000,
        weightedRate: 0.14,
        toDisplayMultiplier: 1 / 90,
      },
      {
        currency: "USD",
        activeBalance: 1_000,
        idleCapital: 200,
        monthlyRunRate: 4,
        weightedRate: 0.04,
        toDisplayMultiplier: 1,
      },
    ]);
    expect(usdAt90.perCurrencyRates[0]?.currency).toBe("USD");
    expect(usdAt90.perCurrencyRates[0]?.totalBalanceNative).toBe(1_000);
    expect(usdAt90.perCurrencyRates[0]?.activeCapitalShare).toBeCloseTo(
      0.5,
      12,
    );
    expect(usdAt90.perCurrencyRates[1]?.currency).toBe("RUB");
    expect(usdAt90.perCurrencyRates[1]?.totalBalanceNative).toBe(90_000);
    expect(usdAt90.perCurrencyRates[1]?.activeCapitalShare).toBeCloseTo(
      0.5,
      12,
    );

    const rubAt60 = aggregatePortfolioSummary("RUB", [
      {
        currency: "RUB",
        activeBalance: 90_000,
        idleCapital: 10_000,
        monthlyRunRate: 1_000,
        weightedRate: 0.14,
        toDisplayMultiplier: 1,
      },
      {
        currency: "USD",
        activeBalance: 1_000,
        idleCapital: 200,
        monthlyRunRate: 4,
        weightedRate: 0.04,
        toDisplayMultiplier: 60,
      },
    ]);
    expect(rubAt60.perCurrencyRates[0]).toEqual({
      currency: "RUB",
      weightedRate: 0.14,
      totalBalanceNative: 90_000,
      activeCapitalShare: 0.6,
    });
    expect(rubAt60.perCurrencyRates[1]).toEqual({
      currency: "USD",
      weightedRate: 0.04,
      totalBalanceNative: 1_000,
      activeCapitalShare: 0.4,
    });
  });

  it("uses unrounded converted sums for shares while keeping rounded display totals", () => {
    const summary = aggregatePortfolioSummary("USD", [
      {
        currency: "RUB",
        activeBalance: 1,
        idleCapital: 0,
        monthlyRunRate: 0,
        weightedRate: 0.12,
        toDisplayMultiplier: 1 / 300,
      },
      {
        currency: "USD",
        activeBalance: 0.01,
        idleCapital: 0,
        monthlyRunRate: 0,
        weightedRate: 0.05,
        toDisplayMultiplier: 1,
      },
    ]);

    const expectedUsdShare = 0.01 / (0.01 + 1 / 300);
    const expectedRubShare = 1 / 300 / (0.01 + 1 / 300);
    expect(summary.totalActiveCapital).toBe(0.01);
    expect(summary.perCurrencyRates[0]?.currency).toBe("USD");
    expect(summary.perCurrencyRates[0]?.activeCapitalShare).toBeCloseTo(
      expectedUsdShare,
      12,
    );
    expect(summary.perCurrencyRates[1]?.currency).toBe("RUB");
    expect(summary.perCurrencyRates[1]?.activeCapitalShare).toBeCloseTo(
      expectedRubShare,
      12,
    );
    expect(
      (summary.perCurrencyRates[0]?.activeCapitalShare ?? 0) +
        (summary.perCurrencyRates[1]?.activeCapitalShare ?? 0),
    ).toBeCloseTo(1, 12);
  });
});
