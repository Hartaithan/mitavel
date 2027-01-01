import type {
  ForecastSeriesRow,
  MaturityEventRow,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import {
  PULSE_NONE,
  PULSE_PLANNED,
  PULSE_URGENT,
} from "@/features/overview/constants/horizons";
import {
  buildCapitalSeries,
  buildHorizonSummary,
  buildMonthlySeries,
  computeMaturityQueryEndDate,
  computeOverviewEffectiveYield,
  getPortfolioTotalCapital,
  hasActivePortfolioCapital,
  hasUrgentMaturityIndicator,
  isUrgentMaturityOutcome,
  splitMaturityEvents,
} from "@/features/overview/utils/projection-series";

const makeSummary = (
  overrides?: Partial<PortfolioSummaryReadModel>,
): PortfolioSummaryReadModel => ({
  displayCurrency: "RUB",
  totalActiveCapital: 1_000_000,
  monthlyPassiveIncome: 12_000,
  weightedNominalRate: 0.144,
  idleCapital: 0,
  perCurrencyRates: [],
  ...overrides,
});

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

const makeEvent = (
  overrides: Partial<MaturityEventRow> &
    Pick<MaturityEventRow, "id" | "date" | "monthIndex" | "actionKind">,
): MaturityEventRow => ({
  instrumentId: `inst-${overrides.id}`,
  instrumentName: `Deposit ${overrides.id}`,
  currency: "RUB",
  principalNative: 500_000,
  principalDisplay: 500_000,
  monthlyIncomeDeltaNative: -5_000,
  monthlyIncomeDeltaDisplay: -5_000,
  targetInstrumentId: null,
  ...overrides,
});

describe("computeMaturityQueryEndDate", () => {
  it("extends non-leap february 1-month horizon to cover 30-day urgent window", () => {
    expect(computeMaturityQueryEndDate("2026-02-01", 1)).toBe("2026-03-03");
  });

  it("extends leap-year february 1-month horizon to cover 30-day urgent window", () => {
    expect(computeMaturityQueryEndDate("2028-02-01", 1)).toBe("2028-03-02");
  });

  it("returns horizon end date when longer than 30-day urgent window", () => {
    expect(computeMaturityQueryEndDate("2026-02-01", 18)).toBe("2027-08-01");
  });
});

describe("isUrgentMaturityOutcome", () => {
  it("returns true for withdraw outcomes and false for planned outcomes", () => {
    expect(isUrgentMaturityOutcome("withdraw")).toBe(true);
    expect(isUrgentMaturityOutcome("withdraw_fallback")).toBe(true);
    expect(isUrgentMaturityOutcome("rollover")).toBe(false);
    expect(isUrgentMaturityOutcome("transfer")).toBe(false);
  });
});

describe("splitMaturityEvents", () => {
  it("filters urgent bell events inclusively within 0..30 days and excludes planned outcomes", () => {
    const anchorDate = "2026-03-01";
    const events: readonly MaturityEventRow[] = [
      makeEvent({
        id: 1,
        date: "2026-02-28",
        monthIndex: 0,
        actionKind: "withdraw",
      }),
      makeEvent({
        id: 2,
        date: "2026-03-01",
        monthIndex: 1,
        actionKind: "withdraw",
      }),
      makeEvent({
        id: 3,
        date: "2026-03-31",
        monthIndex: 1,
        actionKind: "withdraw_fallback",
      }),
      makeEvent({
        id: 4,
        date: "2026-04-01",
        monthIndex: 2,
        actionKind: "withdraw",
      }),
      makeEvent({
        id: 5,
        date: "2026-03-10",
        monthIndex: 1,
        actionKind: "rollover",
      }),
      makeEvent({
        id: 6,
        date: "2026-03-15",
        monthIndex: 1,
        actionKind: "transfer",
      }),
    ];

    const split = splitMaturityEvents(events, anchorDate, 12);

    expect(split.forBell.map((event) => event.id)).toEqual([2, 3]);
  });

  it("excludes monthIndex 0 and monthIndex > horizonMonths from chart and groups same-month events", () => {
    const events: readonly MaturityEventRow[] = [
      makeEvent({
        id: 1,
        date: "2026-03-01",
        monthIndex: 0,
        actionKind: "withdraw",
      }),
      makeEvent({
        id: 2,
        date: "2026-04-10",
        monthIndex: 2,
        actionKind: "rollover",
      }),
      makeEvent({
        id: 3,
        date: "2026-04-20",
        monthIndex: 2,
        actionKind: "withdraw",
      }),
      makeEvent({
        id: 4,
        date: "2026-08-01",
        monthIndex: 6,
        actionKind: "transfer",
      }),
      makeEvent({
        id: 5,
        date: "2026-09-01",
        monthIndex: 7,
        actionKind: "withdraw",
      }),
    ];

    const split = splitMaturityEvents(events, "2026-03-01", 6);

    expect(split.forChart.map((event) => event.id)).toEqual([2, 3, 4]);
    expect(split.byMonth.has(0)).toBe(false);
    expect(split.byMonth.has(7)).toBe(false);
    expect(split.byMonth.get(2)?.map((event) => event.id)).toEqual([2, 3]);
    expect(split.byMonth.get(6)?.map((event) => event.id)).toEqual([4]);
  });
});

describe("hasUrgentMaturityIndicator", () => {
  it("returns true when idleCapital is positive even with no bell events", () => {
    expect(
      hasUrgentMaturityIndicator(makeSummary({ idleCapital: 1 }), []),
    ).toBe(true);
  });

  it("returns true when bellEvents is non-empty even with zero idleCapital", () => {
    const bellEvent = makeEvent({
      id: 1,
      date: "2026-03-10",
      monthIndex: 1,
      actionKind: "withdraw",
    });
    expect(
      hasUrgentMaturityIndicator(makeSummary({ idleCapital: 0 }), [bellEvent]),
    ).toBe(true);
  });

  it("returns false when idleCapital is zero and bellEvents is empty", () => {
    expect(
      hasUrgentMaturityIndicator(makeSummary({ idleCapital: 0 }), []),
    ).toBe(false);
  });
});

describe("buildCapitalSeries", () => {
  it("prepends month 0 with active plus idle capital and accumulates earned interest across withdrawn interest", () => {
    const summary = makeSummary({
      totalActiveCapital: 800_000,
      idleCapital: 200_000,
    });
    const rows: readonly ForecastSeriesRow[] = [
      makeRow({
        monthIndex: 1,
        monthKey: "2026-04",
        totalCapitalDisplay: 1_000_000,
        investedCapitalDisplay: 1_000_000,
        accruedInterestDisplay: 9_500,
        paidInterestDisplay: 9_500,
      }),
      makeRow({
        monthIndex: 2,
        monthKey: "2026-05",
        totalCapitalDisplay: 1_050_000,
        investedCapitalDisplay: 1_050_000,
        netContributionsDisplay: 50_000,
        accruedInterestDisplay: 10_200,
        paidInterestDisplay: 10_200,
      }),
      makeRow({
        monthIndex: 3,
        monthKey: "2026-06",
        totalCapitalDisplay: 1_050_000,
        investedCapitalDisplay: 1_050_000,
        accruedInterestDisplay: 10_300,
        paidInterestDisplay: 10_300,
      }),
    ];

    const series = buildCapitalSeries(summary, rows, "2026-03-15", new Map());
    const horizonSummary = buildHorizonSummary(summary, rows, "2026-03-15");

    expect(series).toHaveLength(4);
    expect(series[0]).toEqual({
      index: 0,
      monthIndex: 0,
      monthKey: "2026-03",
      primaryValue: 1_000_000,
      comparisonValue: 1_000_000,
      earnedInterest: 0,
      pulse: PULSE_NONE,
      pulseKind: "none",
      maturityEvents: [],
    });
    expect(series[1].index).toBe(1);
    expect(series[1].earnedInterest).toBe(9_500);
    expect(series[2].earnedInterest).toBe(19_700);
    expect(series[3].earnedInterest).toBe(30_000);
    expect(series[3].earnedInterest).toBe(horizonSummary.earnedInterestDisplay);
    expect(series[3].primaryValue).toBe(1_050_000);
    expect(series[3].comparisonValue).toBe(1_050_000);
  });

  it("assigns pulse levels for none, planned, and urgent maturity buckets", () => {
    const summary = makeSummary();
    const rows: readonly ForecastSeriesRow[] = [
      makeRow({ monthIndex: 1, monthKey: "2026-04" }),
      makeRow({ monthIndex: 2, monthKey: "2026-05" }),
      makeRow({ monthIndex: 3, monthKey: "2026-06" }),
    ];
    const plannedEvents: readonly MaturityEventRow[] = [
      makeEvent({
        id: 1,
        date: "2026-05-10",
        monthIndex: 2,
        actionKind: "rollover",
      }),
      makeEvent({
        id: 2,
        date: "2026-05-20",
        monthIndex: 2,
        actionKind: "transfer",
      }),
    ];
    const mixedEvents: readonly MaturityEventRow[] = [
      makeEvent({
        id: 3,
        date: "2026-06-05",
        monthIndex: 3,
        actionKind: "rollover",
      }),
      makeEvent({
        id: 4,
        date: "2026-06-15",
        monthIndex: 3,
        actionKind: "withdraw",
      }),
    ];
    const byMonth = new Map<number, readonly MaturityEventRow[]>([
      [2, plannedEvents],
      [3, mixedEvents],
    ]);

    const series = buildCapitalSeries(summary, rows, "2026-03-01", byMonth);

    expect(series[1].pulse).toBe(PULSE_NONE);
    expect(series[1].pulseKind).toBe("none");
    expect(series[1].maturityEvents).toEqual([]);

    expect(series[2].pulse).toBe(PULSE_PLANNED);
    expect(series[2].pulseKind).toBe("planned");
    expect(series[2].maturityEvents).toEqual(plannedEvents);

    expect(series[3].pulse).toBe(PULSE_URGENT);
    expect(series[3].pulseKind).toBe("urgent");
    expect(series[3].maturityEvents).toEqual(mixedEvents);
  });
});

describe("buildMonthlySeries", () => {
  it("maps rows directly, swaps primary and comparison by basis, and preserves zero paid months", () => {
    const rows: readonly ForecastSeriesRow[] = [
      makeRow({
        monthIndex: 1,
        monthKey: "2026-04",
        accruedInterestDisplay: 12_000,
        paidInterestDisplay: 0,
      }),
      makeRow({
        monthIndex: 2,
        monthKey: "2026-05",
        accruedInterestDisplay: 12_500,
        paidInterestDisplay: 24_500,
      }),
    ];
    const urgentEvent = makeEvent({
      id: 1,
      date: "2026-05-31",
      monthIndex: 2,
      actionKind: "withdraw_fallback",
    });
    const byMonth = new Map<number, readonly MaturityEventRow[]>([
      [2, [urgentEvent]],
    ]);

    const accruedSeries = buildMonthlySeries(rows, "accrued", byMonth);
    const paidSeries = buildMonthlySeries(rows, "paid", byMonth);

    expect(accruedSeries).toHaveLength(2);
    expect(accruedSeries[0]).toEqual({
      index: 0,
      monthIndex: 1,
      monthKey: "2026-04",
      primaryValue: 12_000,
      comparisonValue: 0,
      earnedInterest: 12_000,
      pulse: PULSE_NONE,
      pulseKind: "none",
      maturityEvents: [],
    });
    expect(accruedSeries[1]).toEqual({
      index: 1,
      monthIndex: 2,
      monthKey: "2026-05",
      primaryValue: 12_500,
      comparisonValue: 24_500,
      earnedInterest: 12_500,
      pulse: PULSE_URGENT,
      pulseKind: "urgent",
      maturityEvents: [urgentEvent],
    });

    expect(paidSeries[0].primaryValue).toBe(0);
    expect(paidSeries[0].comparisonValue).toBe(12_000);
    expect(paidSeries[0].earnedInterest).toBe(12_000);
    expect(paidSeries[1].primaryValue).toBe(24_500);
    expect(paidSeries[1].comparisonValue).toBe(12_500);
  });

  it("handles a 1-month horizon cleanly", () => {
    const rows: readonly ForecastSeriesRow[] = [
      makeRow({
        monthIndex: 1,
        monthKey: "2026-04",
        accruedInterestDisplay: 8_500,
        paidInterestDisplay: 8_500,
      }),
    ];

    const series = buildMonthlySeries(rows, "accrued", new Map());

    expect(series).toHaveLength(1);
    expect(series[0].index).toBe(0);
    expect(series[0].monthIndex).toBe(1);
    expect(series[0].primaryValue).toBe(8_500);
  });
});

describe("buildHorizonSummary", () => {
  it("computes invested capital, earned interest, yield pct, and idle capital warning", () => {
    const summary = makeSummary({
      totalActiveCapital: 900_000,
      idleCapital: 100_000,
    });
    const rows: readonly ForecastSeriesRow[] = [
      makeRow({
        monthIndex: 1,
        monthKey: "2026-04",
        totalCapitalDisplay: 1_110_000,
        idleCapitalDisplay: 50_000,
        netContributionsDisplay: 100_000,
        accruedInterestDisplay: 10_000,
      }),
      makeRow({
        monthIndex: 2,
        monthKey: "2026-05",
        totalCapitalDisplay: 1_270_000,
        idleCapitalDisplay: 25_000,
        netContributionsDisplay: 150_000,
        accruedInterestDisplay: 15_000,
      }),
    ];

    const result = buildHorizonSummary(summary, rows, "2026-03-01");

    expect(result).toEqual({
      horizonMonths: 2,
      endMonthKey: "2026-05",
      openingCapitalDisplay: 1_000_000,
      endingCapitalDisplay: 1_270_000,
      investedCapitalDisplay: 1_250_000,
      netContributionsDisplay: 250_000,
      earnedInterestDisplay: 25_000,
      earnedPctOnInvested: 25_000 / 1_250_000,
      endingIdleCapitalDisplay: 25_000,
      hasIdleCapitalWarning: true,
    });
  });

  it("computes invested capital accurately when net contributions are negative", () => {
    const summary = makeSummary({
      totalActiveCapital: 1_000_000,
      idleCapital: 0,
    });
    const rows: readonly ForecastSeriesRow[] = [
      makeRow({
        monthIndex: 1,
        monthKey: "2026-04",
        totalCapitalDisplay: 810_000,
        idleCapitalDisplay: 0,
        netContributionsDisplay: -200_000,
        accruedInterestDisplay: 10_000,
      }),
    ];

    const result = buildHorizonSummary(summary, rows, "2026-03-01");

    expect(result.investedCapitalDisplay).toBe(800_000);
    expect(result.netContributionsDisplay).toBe(-200_000);
    expect(result.earnedPctOnInvested).toBeCloseTo(0.0125, 12);
    expect(result.hasIdleCapitalWarning).toBe(false);
  });

  it("returns null earnedPctOnInvested when investedCapitalDisplay is zero or negative", () => {
    const summary = makeSummary({
      totalActiveCapital: 500_000,
      idleCapital: 0,
    });
    const zeroInvestedRows: readonly ForecastSeriesRow[] = [
      makeRow({
        monthIndex: 1,
        monthKey: "2026-04",
        totalCapitalDisplay: 5_000,
        netContributionsDisplay: -500_000,
        accruedInterestDisplay: 5_000,
      }),
    ];
    const negativeInvestedRows: readonly ForecastSeriesRow[] = [
      makeRow({
        monthIndex: 1,
        monthKey: "2026-04",
        totalCapitalDisplay: 0,
        netContributionsDisplay: -600_000,
        accruedInterestDisplay: 5_000,
      }),
    ];

    const zeroResult = buildHorizonSummary(
      summary,
      zeroInvestedRows,
      "2026-03-01",
    );
    const negativeResult = buildHorizonSummary(
      summary,
      negativeInvestedRows,
      "2026-03-01",
    );

    expect(zeroResult.investedCapitalDisplay).toBe(0);
    expect(zeroResult.earnedPctOnInvested).toBeNull();
    expect(negativeResult.investedCapitalDisplay).toBe(-100_000);
    expect(negativeResult.earnedPctOnInvested).toBeNull();
  });

  it("falls back to anchor month and opening capital when rows are empty", () => {
    const summary = makeSummary({
      totalActiveCapital: 400_000,
      idleCapital: 50_000,
    });

    const result = buildHorizonSummary(summary, [], "2026-03-15");

    expect(result).toEqual({
      horizonMonths: 0,
      endMonthKey: "2026-03",
      openingCapitalDisplay: 450_000,
      endingCapitalDisplay: 450_000,
      investedCapitalDisplay: 450_000,
      netContributionsDisplay: 0,
      earnedInterestDisplay: 0,
      earnedPctOnInvested: 0,
      endingIdleCapitalDisplay: 50_000,
      hasIdleCapitalWarning: true,
    });
  });
});

describe("overview summary helpers", () => {
  it("sums active and idle capital as total portfolio capital", () => {
    expect(
      getPortfolioTotalCapital(
        makeSummary({ totalActiveCapital: 400_000, idleCapital: 50_000 }),
      ),
    ).toBe(450_000);
  });

  it("checks both positive active capital and non-empty per-currency rates", () => {
    const rate = {
      currency: "RUB" as const,
      weightedRate: 0.14,
      totalBalanceNative: 100_000,
      activeCapitalShare: 1,
    };

    expect(
      hasActivePortfolioCapital(
        makeSummary({ totalActiveCapital: 100_000, perCurrencyRates: [rate] }),
      ),
    ).toBe(true);
    expect(
      hasActivePortfolioCapital(
        makeSummary({ totalActiveCapital: 0, perCurrencyRates: [rate] }),
      ),
    ).toBe(false);
    expect(
      hasActivePortfolioCapital(
        makeSummary({ totalActiveCapital: 100_000, perCurrencyRates: [] }),
      ),
    ).toBe(false);
  });

  it("computes effective yield with inactive tax and inflation defaults", () => {
    expect(
      computeOverviewEffectiveYield(makeSummary({ weightedNominalRate: 0.15 })),
    ).toEqual({
      nominalAnnualRate: 0.15,
      afterTaxAnnualRate: 0.15,
      realAnnualRate: 0.15,
    });
  });
});
