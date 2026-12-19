import type { ForecastSeriesRow } from "@/database/models/repository";
import { applyExpensesOverlay } from "@/features/read-model/modifiers/expenses-overlay";

const makeRow = (
  monthIndex: number,
  monthKey: string,
  monthlyRunRateDisplay: number,
): ForecastSeriesRow => ({
  monthIndex,
  monthKey,
  activeBalanceDisplay: 1_000_000,
  idleCapitalDisplay: 0,
  totalCapitalDisplay: 1_000_000,
  investedCapitalDisplay: 1_000_000,
  netContributionsDisplay: 0,
  paidInterestDisplay: monthlyRunRateDisplay,
  accruedInterestDisplay: monthlyRunRateDisplay,
  monthlyRunRateDisplay,
  weightedRateDisplay: 0.12,
});

describe("applyExpensesOverlay", () => {
  it("returns empty defaults for empty rows", () => {
    const result = applyExpensesOverlay([], { monthlyExpensesDisplay: 50_000 });

    expect(result).toEqual({
      points: [],
      openingCoverageRatio: null,
      endingCoverageRatio: null,
      openingSurplusOrShortfallDisplay: 0,
      endingSurplusOrShortfallDisplay: 0,
      crossoverMonthIndex: null,
      crossoverMonthKey: null,
    });
  });

  it("handles zero expenses with null coverageRatio and no crossover", () => {
    const rows = [makeRow(0, "2026-01", 10_000), makeRow(1, "2026-02", 12_000)];

    const result = applyExpensesOverlay(rows, { monthlyExpensesDisplay: 0 });

    expect(result.openingCoverageRatio).toBeNull();
    expect(result.endingCoverageRatio).toBeNull();
    expect(result.openingSurplusOrShortfallDisplay).toBe(10_000);
    expect(result.endingSurplusOrShortfallDisplay).toBe(12_000);
    expect(result.crossoverMonthIndex).toBeNull();
    expect(result.crossoverMonthKey).toBeNull();
    expect(result.points[0].isCovered).toBe(false);
    expect(result.points[1].isCovered).toBe(false);
  });

  it("detects first crossover and computes surplus/shortfall for flat expenses", () => {
    const rows = [
      makeRow(0, "2026-01", 30_000),
      makeRow(6, "2026-07", 50_000),
      makeRow(12, "2027-01", 65_000),
    ];

    const result = applyExpensesOverlay(rows, {
      monthlyExpensesDisplay: 50_000,
    });

    expect(result.openingCoverageRatio).toBeCloseTo(0.6, 12);
    expect(result.endingCoverageRatio).toBeCloseTo(1.3, 12);
    expect(result.openingSurplusOrShortfallDisplay).toBe(-20_000);
    expect(result.endingSurplusOrShortfallDisplay).toBe(15_000);
    expect(result.crossoverMonthIndex).toBe(6);
    expect(result.crossoverMonthKey).toBe("2026-07");
    expect(result.points.map((point) => point.isCovered)).toEqual([
      false,
      true,
      true,
    ]);
  });

  it("shifts crossover later or prevents it when expenses are indexed by inflation", () => {
    const rows = [
      makeRow(0, "2026-01", 40_000),
      makeRow(12, "2027-01", 52_000),
      makeRow(24, "2028-01", 61_000),
    ];

    const flatResult = applyExpensesOverlay(rows, {
      monthlyExpensesDisplay: 50_000,
      indexByInflation: false,
      inflationRate: 0.1,
    });
    expect(flatResult.crossoverMonthIndex).toBe(12);

    const indexedWithCrossover = applyExpensesOverlay(rows, {
      monthlyExpensesDisplay: 50_000,
      indexByInflation: true,
      inflationRate: 0.1,
    });
    expect(indexedWithCrossover.points[1].monthlyExpensesDisplay).toBeCloseTo(
      55_000,
      8,
    );
    expect(indexedWithCrossover.points[1].isCovered).toBe(false);
    expect(indexedWithCrossover.points[2].monthlyExpensesDisplay).toBeCloseTo(
      60_500,
      8,
    );
    expect(indexedWithCrossover.points[2].isCovered).toBe(true);
    expect(indexedWithCrossover.crossoverMonthIndex).toBe(24);
    expect(indexedWithCrossover.crossoverMonthKey).toBe("2028-01");

    const indexedNoCrossover = applyExpensesOverlay(rows, {
      monthlyExpensesDisplay: 50_000,
      indexByInflation: true,
      inflationRate: 0.2,
    });
    expect(indexedNoCrossover.crossoverMonthIndex).toBeNull();
    expect(indexedNoCrossover.crossoverMonthKey).toBeNull();
    expect(indexedNoCrossover.endingCoverageRatio).toBeCloseTo(
      61_000 / 72_000,
      8,
    );
  });

  it("throws RangeError for negative or non-finite expenses or invalid inflationRate", () => {
    const rows = [makeRow(0, "2026-01", 10_000)];

    expect(() =>
      applyExpensesOverlay(rows, { monthlyExpensesDisplay: -1 }),
    ).toThrow(RangeError);
    expect(() =>
      applyExpensesOverlay(rows, { monthlyExpensesDisplay: Number.NaN }),
    ).toThrow(RangeError);
    expect(() =>
      applyExpensesOverlay(rows, {
        monthlyExpensesDisplay: 10_000,
        inflationRate: -1,
      }),
    ).toThrow(RangeError);
    expect(() =>
      applyExpensesOverlay(rows, {
        monthlyExpensesDisplay: 10_000,
        inflationRate: Number.POSITIVE_INFINITY,
      }),
    ).toThrow(RangeError);
  });
});
