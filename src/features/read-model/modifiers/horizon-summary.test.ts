import type { ForecastSeriesRow } from "@/database/models/repository";
import { computeHorizonSummaryWithModes } from "@/features/read-model/modifiers/horizon-summary";

const makeRow = (
  overrides: Partial<ForecastSeriesRow> &
    Pick<ForecastSeriesRow, "monthIndex" | "monthKey">,
): ForecastSeriesRow => ({
  activeBalanceDisplay: 1_000_000,
  idleCapitalDisplay: 0,
  totalCapitalDisplay: 1_000_000,
  investedCapitalDisplay: 1_000_000,
  netContributionsDisplay: 0,
  paidInterestDisplay: 10_000,
  accruedInterestDisplay: 10_000,
  monthlyRunRateDisplay: 10_000,
  weightedRateDisplay: 0.12,
  ...overrides,
});

describe("computeHorizonSummaryWithModes", () => {
  it("returns zeroed summary and empty points for empty rows", () => {
    const result = computeHorizonSummaryWithModes([], { inflationRate: 0.08 });

    expect(result).toEqual({
      monthCount: 0,
      endingCapitalDisplay: 0,
      endingActiveBalanceDisplay: 0,
      endingIdleCapitalDisplay: 0,
      endingMonthlyRunRateDisplay: 0,
      endingWeightedRateDisplay: 0,
      totalNetContributionsDisplay: 0,
      totalPaidInterestDisplay: 0,
      totalAccruedInterestDisplay: 0,
      totalTaxDisplay: 0,
      netPaidInterestDisplay: 0,
      endingCapitalAfterTaxDisplay: 0,
      endingCapitalReal: 0,
      endingCapitalAfterTaxReal: 0,
      endingMonthlyRunRateReal: 0,
      totalPaidInterestReal: 0,
      totalTaxReal: 0,
      netPaidInterestReal: 0,
      effectiveRealYieldRate: 0,
      points: [],
    });
  });

  it("accumulates nominal totals without inflation or tax", () => {
    const rows: readonly ForecastSeriesRow[] = [
      makeRow({
        monthIndex: 0,
        monthKey: "2026-01",
        activeBalanceDisplay: 900_000,
        idleCapitalDisplay: 100_000,
        totalCapitalDisplay: 1_000_000,
        netContributionsDisplay: 50_000,
        paidInterestDisplay: 0,
        accruedInterestDisplay: 8_000,
        monthlyRunRateDisplay: 10_000,
        weightedRateDisplay: 0.12,
      }),
      makeRow({
        monthIndex: 12,
        monthKey: "2027-01",
        activeBalanceDisplay: 1_100_000,
        idleCapitalDisplay: 50_000,
        totalCapitalDisplay: 1_150_000,
        netContributionsDisplay: 25_000,
        paidInterestDisplay: 120_000,
        accruedInterestDisplay: 120_000,
        monthlyRunRateDisplay: 13_200,
        weightedRateDisplay: 0.13,
      }),
    ];

    const result = computeHorizonSummaryWithModes(rows);

    expect(result.monthCount).toBe(2);
    expect(result.endingCapitalDisplay).toBe(1_150_000);
    expect(result.endingActiveBalanceDisplay).toBe(1_100_000);
    expect(result.endingIdleCapitalDisplay).toBe(50_000);
    expect(result.endingMonthlyRunRateDisplay).toBe(13_200);
    expect(result.endingWeightedRateDisplay).toBe(0.13);
    expect(result.totalNetContributionsDisplay).toBe(75_000);
    expect(result.totalPaidInterestDisplay).toBe(120_000);
    expect(result.totalAccruedInterestDisplay).toBe(128_000);
    expect(result.totalTaxDisplay).toBe(0);
    expect(result.netPaidInterestDisplay).toBe(120_000);
    expect(result.endingCapitalAfterTaxDisplay).toBe(1_150_000);
    expect(result.endingCapitalReal).toBe(1_150_000);
    expect(result.endingCapitalAfterTaxReal).toBe(1_150_000);
    expect(result.endingMonthlyRunRateReal).toBe(13_200);
    expect(result.totalPaidInterestReal).toBe(120_000);
    expect(result.totalTaxReal).toBe(0);
    expect(result.netPaidInterestReal).toBe(120_000);
    expect(result.effectiveRealYieldRate).toBeCloseTo(0.13, 12);
    expect(result.points).toHaveLength(2);
  });

  it("discounts per-month series and totals accurately by inflation rate", () => {
    const inflationRate = 0.1;
    const rows: readonly ForecastSeriesRow[] = [
      makeRow({
        monthIndex: 0,
        monthKey: "2026-01",
        totalCapitalDisplay: 1_000_000,
        paidInterestDisplay: 10_000,
        monthlyRunRateDisplay: 11_000,
      }),
      makeRow({
        monthIndex: 6,
        monthKey: "2026-07",
        totalCapitalDisplay: 1_100_000,
        paidInterestDisplay: 20_000,
        monthlyRunRateDisplay: 12_000,
      }),
      makeRow({
        monthIndex: 12,
        monthKey: "2027-01",
        totalCapitalDisplay: 1_210_000,
        paidInterestDisplay: 33_000,
        monthlyRunRateDisplay: 13_200,
        weightedRateDisplay: 0.1,
      }),
    ];

    const result = computeHorizonSummaryWithModes(rows, { inflationRate });
    const d6 = Math.pow(1.1, 0.5);
    const d12 = 1.1;

    expect(result.points[0].realCapitalDisplay).toBeCloseTo(1_000_000, 8);
    expect(result.points[1].realCapitalDisplay).toBeCloseTo(1_100_000 / d6, 8);
    expect(result.points[2].realCapitalDisplay).toBeCloseTo(1_210_000 / d12, 8);
    expect(result.points[2].realMonthlyRunRateDisplay).toBeCloseTo(
      13_200 / d12,
      8,
    );
    expect(result.endingCapitalReal).toBeCloseTo(1_100_000, 8);
    expect(result.endingMonthlyRunRateReal).toBeCloseTo(12_000, 8);
    expect(result.totalPaidInterestReal).toBeCloseTo(
      10_000 + 20_000 / d6 + 33_000 / d12,
      8,
    );
    expect(result.effectiveRealYieldRate).toBeCloseTo(0, 12);
  });

  it("applies progressive annual paid-interest tax across calendar years and computes negative Fisher yield", () => {
    const rows: readonly ForecastSeriesRow[] = [
      makeRow({
        monthIndex: 10,
        monthKey: "2026-11",
        totalCapitalDisplay: 1_050_000,
        paidInterestDisplay: 80_000,
      }),
      makeRow({
        monthIndex: 11,
        monthKey: "2026-12",
        totalCapitalDisplay: 1_100_000,
        paidInterestDisplay: 70_000,
      }),
      makeRow({
        monthIndex: 22,
        monthKey: "2027-11",
        totalCapitalDisplay: 1_200_000,
        paidInterestDisplay: 50_000,
      }),
      makeRow({
        monthIndex: 23,
        monthKey: "2027-12",
        totalCapitalDisplay: 1_300_000,
        paidInterestDisplay: 100_000,
        weightedRateDisplay: 0.08,
      }),
    ];

    const computeAnnualTax = jest.fn(
      (annualPaidInterest: number, calendarYear: number): number => {
        const deduction = calendarYear === 2026 ? 100_000 : 120_000;
        return Math.max(0, annualPaidInterest - deduction) * 0.13;
      },
    );

    const inflationRate = 0.1;
    const result = computeHorizonSummaryWithModes(rows, {
      inflationRate,
      computeAnnualTax,
    });

    expect(computeAnnualTax).toHaveBeenCalledTimes(2);
    expect(computeAnnualTax).toHaveBeenNthCalledWith(1, 150_000, 2026);
    expect(computeAnnualTax).toHaveBeenNthCalledWith(2, 150_000, 2027);

    const tax2026 = (150_000 - 100_000) * 0.13;
    const tax2027 = (150_000 - 120_000) * 0.13;
    const expectedTotalTax = tax2026 + tax2027;
    const expectedTotalTaxReal =
      tax2026 / Math.pow(1.1, 11 / 12) + tax2027 / Math.pow(1.1, 23 / 12);

    expect(result.totalPaidInterestDisplay).toBe(300_000);
    expect(result.totalTaxDisplay).toBeCloseTo(expectedTotalTax, 8);
    expect(result.netPaidInterestDisplay).toBeCloseTo(
      300_000 - expectedTotalTax,
      8,
    );
    expect(result.endingCapitalAfterTaxDisplay).toBeCloseTo(
      1_300_000 - expectedTotalTax,
      8,
    );
    expect(result.totalTaxReal).toBeCloseTo(expectedTotalTaxReal, 8);
    expect(result.netPaidInterestReal).toBeCloseTo(
      result.totalPaidInterestReal - expectedTotalTaxReal,
      8,
    );
    expect(result.endingCapitalAfterTaxReal).toBeCloseTo(
      (1_300_000 - expectedTotalTax) / Math.pow(1.1, 23 / 12),
      8,
    );

    const effectiveTaxRatio = expectedTotalTax / 300_000;
    const afterTaxRate = 0.08 * (1 - effectiveTaxRatio);
    const expectedRealYield = (1 + afterTaxRate) / 1.1 - 1;
    expect(result.effectiveRealYieldRate).toBeLessThan(0);
    expect(result.effectiveRealYieldRate).toBeCloseTo(expectedRealYield, 12);
  });

  it("throws RangeError for invalid inflationRate or non-finite annual tax", () => {
    const rows = [makeRow({ monthIndex: 0, monthKey: "2026-01" })];

    expect(() =>
      computeHorizonSummaryWithModes(rows, { inflationRate: -1 }),
    ).toThrow(RangeError);
    expect(() =>
      computeHorizonSummaryWithModes(rows, { inflationRate: -1.5 }),
    ).toThrow(RangeError);
    expect(() =>
      computeHorizonSummaryWithModes(rows, { inflationRate: Number.NaN }),
    ).toThrow(RangeError);
    expect(() =>
      computeHorizonSummaryWithModes(rows, { inflationRate: Infinity }),
    ).toThrow(RangeError);
    expect(() =>
      computeHorizonSummaryWithModes(rows, {
        computeAnnualTax: () => Number.NaN,
      }),
    ).toThrow(RangeError);
    expect(() =>
      computeHorizonSummaryWithModes([
        makeRow({ monthIndex: 1, monthKey: "bad-key" }),
      ]),
    ).toThrow(RangeError);
  });
});
