import { CURRENCY_CODES } from "@/constants/currencies";
import { createBetterSqlite3Executor } from "@/database/executor/better-sqlite3";
import { openSqlJsExecutor } from "@/database/executor/sql-js.web";
import type {
  ReadModelLifecycleStatus,
  ReadModelSparklineTrend,
} from "@/database/models/read-model-types";
import type {
  PortfolioSummaryPerCurrencyRate,
  ReadModelRepository,
} from "@/database/models/repository";
import { createSqliteReadModelRepository } from "@/database/repository";
import { SPARKLINE_HORIZON_MONTHS } from "@/database/writers/materialize-projection";
import {
  PROJECTION_ENGINE_VERSION,
  runNativePortfolioProjection,
  runPortfolioProjection,
} from "@/features/projection-engine/engine/portfolio-projection";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { PortfolioProjectionResult } from "@/features/projection-engine/models/portfolio-projection";
import type {
  CurrencyCode,
  CurrencyConverter,
  FxRateTable,
} from "@/models/currency";
import { roundToCurrencyMinorUnits } from "@/utils/currency";
import { createCurrencyConverter } from "@/utils/currency-converter";
import {
  CANONICAL_ANCHOR_DATE,
  CANONICAL_DISPLAY_CURRENCY,
  CANONICAL_FX_RATES,
  createCanonicalPortfolioInstruments,
} from "../../tests/fixtures/canonical-portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../tests/fixtures/instruments";

const SPARKLINE_TREND_EPSILON = 1e-9;

interface RepositoryBackend {
  readonly label: string;
  readonly create: () => Promise<ReadModelRepository>;
}

interface ExpectedInstrumentMetrics {
  readonly lifecycle: ReadModelLifecycleStatus;
  readonly openingBalanceNative: number;
  readonly openingBalanceDisplay: number;
  readonly monthlyYieldNative: number;
  readonly monthlyYieldDisplay: number;
  readonly sparklinePoints: readonly number[];
  readonly sparklineTrend: ReadModelSparklineTrend;
}

interface MonthlyYieldPair {
  readonly native: number;
  readonly display: number;
}

interface ExpectedMonthlyYieldInput {
  readonly instrument: ProjectionInstrument;
  readonly lifecycle: ReadModelLifecycleStatus;
  readonly openingBalanceNative: number;
  readonly displayCurrency: CurrencyCode;
  readonly converter: CurrencyConverter;
}

interface ExpectedCurrencySummaryEntry {
  readonly currency: CurrencyCode;
  readonly weightedRate: number;
  readonly totalBalanceNative: number;
  readonly convertedActive: number;
}

// preserve display-currency-first ordering defined by summary queries
const computeExpectedPerCurrencyRates = (
  projection: PortfolioProjectionResult,
): readonly PortfolioSummaryPerCurrencyRate[] => {
  const converter = createCurrencyConverter(projection.fxRates);
  const orderedCurrencies = [
    projection.displayCurrency,
    ...CURRENCY_CODES.filter((code) => code !== projection.displayCurrency),
  ];
  const { byCurrency } = projection.openingSnapshot.metrics;
  const entries: ExpectedCurrencySummaryEntry[] = [];
  let totalConvertedActive = 0;
  for (const currency of orderedCurrencies) {
    const metrics = byCurrency[currency];
    if (metrics === undefined || metrics.activeBalance <= 0) continue;
    const convertedActive = converter.convert(
      metrics.activeBalance,
      currency,
      projection.displayCurrency,
      { round: false },
    );
    if (convertedActive <= 0) continue;
    totalConvertedActive += convertedActive;
    entries.push({
      currency,
      weightedRate: metrics.weightedAverageRate,
      totalBalanceNative: metrics.activeBalance,
      convertedActive,
    });
  }
  if (totalConvertedActive <= 0) return [];
  return entries.map((entry) => ({
    currency: entry.currency,
    weightedRate: entry.weightedRate,
    totalBalanceNative: entry.totalBalanceNative,
    activeCapitalShare: entry.convertedActive / totalConvertedActive,
  }));
};

// evaluate trend direction strictly across active months
const computeExpectedSparklineTrend = (
  activeBalances: readonly number[],
): ReadModelSparklineTrend => {
  if (activeBalances.length < 2) return "nominal";
  const first = activeBalances[0];
  const last = activeBalances[activeBalances.length - 1];
  if (last - first > SPARKLINE_TREND_EPSILON) return "positive";
  if (first - last > SPARKLINE_TREND_EPSILON) return "negative";
  return "nominal";
};

// compute native and display monthly yield only when instrument is active at anchor
const computeExpectedMonthlyYield = ({
  instrument,
  lifecycle,
  openingBalanceNative,
  displayCurrency,
  converter,
}: ExpectedMonthlyYieldInput): MonthlyYieldPair => {
  if (lifecycle !== "active") return { native: 0, display: 0 };
  const native = roundToCurrencyMinorUnits(
    (openingBalanceNative * instrument.annualRate) / 12,
    instrument.currency,
  );
  const display = converter.convert(
    native,
    instrument.currency,
    displayCurrency,
    { round: true },
  );
  return { native, display };
};

const computeExpectedInstrumentMetrics = (
  projection18: PortfolioProjectionResult,
  instruments: readonly ProjectionInstrument[],
): ReadonlyMap<InstrumentId, ExpectedInstrumentMetrics> => {
  const converter = createCurrencyConverter(projection18.fxRates);
  const snapshots = [
    projection18.openingSnapshot,
    ...projection18.monthlySnapshots,
  ];
  const result = new Map<InstrumentId, ExpectedInstrumentMetrics>();

  for (const instrument of instruments) {
    const openingEntry = projection18.openingSnapshot.instruments.find(
      (item) => item.id === instrument.id,
    );
    // map engine "dormant" status to read-model "planned" lifecycle
    const engineStatus = openingEntry?.status ?? "dormant";
    const lifecycle: ReadModelLifecycleStatus =
      engineStatus === "dormant" ? "planned" : engineStatus;
    const openingBalanceNative = openingEntry?.balance ?? instrument.balance;
    const openingBalanceDisplay = converter.convert(
      openingBalanceNative,
      instrument.currency,
      projection18.displayCurrency,
      { round: true },
    );
    const monthlyYield = computeExpectedMonthlyYield({
      instrument,
      lifecycle,
      openingBalanceNative,
      displayCurrency: projection18.displayCurrency,
      converter,
    });
    // collect full 18-month trajectory including opening snapshot
    const trajectory = snapshots
      .map((snap) => snap.instruments.find((item) => item.id === instrument.id))
      .filter((item) => item !== undefined);
    const activeBalances = trajectory
      .filter((item) => item.status === "active")
      .map((item) => item.balance);

    result.set(instrument.id, {
      lifecycle,
      openingBalanceNative,
      openingBalanceDisplay,
      monthlyYieldNative: monthlyYield.native,
      monthlyYieldDisplay: monthlyYield.display,
      sparklinePoints: trajectory.map((item) => item.balance),
      sparklineTrend: computeExpectedSparklineTrend(activeBalances),
    });
  }

  return result;
};

const BACKENDS: readonly RepositoryBackend[] = [
  {
    label: "sqlite (better-sqlite3)",
    create: async () =>
      createSqliteReadModelRepository(createBetterSqlite3Executor(":memory:")),
  },
  {
    label: "sql.js (wasm)",
    create: async () =>
      createSqliteReadModelRepository(await openSqlJsExecutor()),
  },
];

describe.each(BACKENDS)("ReadModelRepository parity ($label)", ({ create }) => {
  const repositories: ReadModelRepository[] = [];

  const openRepo = async (
    displayCurrency: CurrencyCode = CANONICAL_DISPLAY_CURRENCY,
    fxRates: FxRateTable = CANONICAL_FX_RATES,
  ): Promise<ReadModelRepository> => {
    const repo = await create();
    repositories.push(repo);
    await repo.init();
    await repo.upsertFxRates({ displayCurrency, fxRates });
    return repo;
  };

  afterEach(async () => {
    while (repositories.length > 0) {
      const repo = repositories.pop();
      if (repo !== undefined) await repo.close();
    }
  });

  it("matches runPortfolioProjection and computePortfolioMetrics across canonical 120m and 18m windows", async () => {
    const repo = await openRepo();
    const instruments = createCanonicalPortfolioInstruments();

    const native120 = runNativePortfolioProjection({
      instruments,
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      horizonMonths: 120,
    });
    const full18 = runPortfolioProjection({
      instruments,
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      horizonMonths: 18,
      displayCurrency: CANONICAL_DISPLAY_CURRENCY,
      fxRates: CANONICAL_FX_RATES,
    });
    const full120 = runPortfolioProjection({
      instruments,
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      horizonMonths: 120,
      displayCurrency: CANONICAL_DISPLAY_CURRENCY,
      fxRates: CANONICAL_FX_RATES,
    });

    await repo.materializeProjection({
      engineVersion: PROJECTION_ENGINE_VERSION,
      simHash: "canonical-hash",
      instruments,
      projection: native120,
      updatedAt: 1_700_000_000_000,
    });

    const meta = await repo.getMeta();
    expect(meta).toEqual({
      engineVersion: PROJECTION_ENGINE_VERSION,
      simHash: "canonical-hash",
      maxComputedMonths: 120,
      anchorDate: CANONICAL_ANCHOR_DATE,
      updatedAt: 1_700_000_000_000,
    });

    const summary = await repo.queryPortfolioSummary();
    const openingDisplay = full120.openingSnapshot.metrics.inDisplayCurrency;
    const expectedPerCurrencyRates = computeExpectedPerCurrencyRates(full120);
    const expectedByInstrumentId = computeExpectedInstrumentMetrics(
      full18,
      instruments,
    );

    expect(summary.displayCurrency).toBe(CANONICAL_DISPLAY_CURRENCY);
    expect(summary.totalActiveCapital).toBe(openingDisplay.activeBalance);
    expect(summary.monthlyPassiveIncome).toBe(openingDisplay.monthlyRunRate);
    expect(summary.weightedNominalRate).toBeCloseTo(
      openingDisplay.weightedAverageRate,
      12,
    );
    expect(summary.idleCapital).toBe(openingDisplay.cumulativeIdleCapital);
    expect(summary.perCurrencyRates).toEqual(expectedPerCurrencyRates);

    const forecast18 = await repo.queryForecastSeries(18);
    expect(forecast18.displayCurrency).toBe(CANONICAL_DISPLAY_CURRENCY);
    expect(forecast18.rows).toHaveLength(18);
    for (let i = 0; i < 18; i += 1) {
      const row = forecast18.rows[i];
      const expected = full18.monthlySnapshots[i];
      const m = expected.metrics.inDisplayCurrency;
      expect(row.monthIndex).toBe(i + 1);
      expect(row.monthKey).toBe(expected.monthKey);
      expect(row.activeBalanceDisplay).toBe(m.activeBalance);
      expect(row.idleCapitalDisplay).toBe(m.cumulativeIdleCapital);
      expect(row.totalCapitalDisplay).toBe(m.totalCapital);
      expect(row.paidInterestDisplay).toBe(m.monthlyPaidInterest);
      expect(row.accruedInterestDisplay).toBe(m.monthlyAccruedInterest);
      expect(row.monthlyRunRateDisplay).toBe(m.monthlyRunRate);
      expect(row.weightedRateDisplay).toBeCloseTo(m.weightedAverageRate, 12);
    }

    const forecast120 = await repo.queryForecastSeries(120);
    expect(forecast120.rows).toHaveLength(120);
    for (let i = 0; i < 120; i += 1) {
      const row = forecast120.rows[i];
      const expected = full120.monthlySnapshots[i];
      const m = expected.metrics.inDisplayCurrency;
      expect(row.activeBalanceDisplay).toBe(m.activeBalance);
      expect(row.idleCapitalDisplay).toBe(m.cumulativeIdleCapital);
      expect(row.totalCapitalDisplay).toBe(m.totalCapital);
      expect(row.paidInterestDisplay).toBe(m.monthlyPaidInterest);
      expect(row.accruedInterestDisplay).toBe(m.monthlyAccruedInterest);
      expect(row.monthlyRunRateDisplay).toBe(m.monthlyRunRate);
      expect(row.weightedRateDisplay).toBeCloseTo(m.weightedAverageRate, 12);
    }

    const instResult = await repo.queryPortfolioInstruments();
    expect(instResult.displayCurrency).toBe(CANONICAL_DISPLAY_CURRENCY);
    expect(instResult.rows).toHaveLength(instruments.length);
    for (const row of instResult.rows) {
      const expected = expectedByInstrumentId.get(row.instrumentId);
      expect(expected).toBeDefined();
      if (expected === undefined) continue;
      expect(row.status).toBe(expected.lifecycle);
      expect(row.openingBalanceNative).toBe(expected.openingBalanceNative);
      expect(row.openingBalanceDisplay).toBe(expected.openingBalanceDisplay);
      expect(row.monthlyYieldNative).toBe(expected.monthlyYieldNative);
      expect(row.monthlyYieldDisplay).toBe(expected.monthlyYieldDisplay);
      expect(row.sparklinePoints).toHaveLength(SPARKLINE_HORIZON_MONTHS + 1);
      expect(row.sparklinePoints).toEqual(expected.sparklinePoints);
      expect(row.sparklineTrend).toBe(expected.sparklineTrend);
    }

    const counts = await repo.queryFilterCounts();
    expect(counts).toEqual({
      all: 7,
      deposits: 5,
      savings: 1,
      planned: 1,
    });

    const depositsOnly = await repo.queryPortfolioInstruments({
      filter: "deposits",
    });
    expect(depositsOnly.rows).toHaveLength(5);
    const savingsOnly = await repo.queryPortfolioInstruments({
      filter: "savings",
    });
    expect(savingsOnly.rows).toHaveLength(1);
    const plannedOnly = await repo.queryPortfolioInstruments({
      filter: "planned",
    });
    expect(plannedOnly.rows).toHaveLength(1);
    expect(plannedOnly.rows[0].instrumentId).toBe("bank-c-rollover-deposit");

    const maturities = await repo.queryMaturityEvents();
    expect(maturities.displayCurrency).toBe(CANONICAL_DISPLAY_CURRENCY);
    expect(maturities.rows).toHaveLength(native120.events.maturities.length);
    expect(maturities.rows.map((r) => r.instrumentId)).toEqual(
      native120.events.maturities.map((e) => e.sourceInstrumentId),
    );
    const bankCRow = maturities.rows.find(
      (r) => r.instrumentId === "bank-c-deposit",
    );
    expect(bankCRow).toBeDefined();
    if (bankCRow !== undefined) {
      expect(bankCRow.actionKind).toBe("rollover");
      expect(bankCRow.targetInstrumentId).toBe("bank-c-rollover-deposit");
      expect(bankCRow.monthIndex).toBe(3);
      expect(bankCRow.principalNative).toBe(1_000_000);
      expect(bankCRow.monthlyIncomeDeltaNative).toBe(
        roundToCurrencyMinorUnits(
          (1_000_000 * 0.105) / 12 - (1_000_000 * 0.132) / 12,
          "RUB",
        ),
      );
      expect(bankCRow.monthlyIncomeDeltaDisplay).toBe(
        bankCRow.monthlyIncomeDeltaNative,
      );
    }
    const bankARow = maturities.rows.find(
      (r) => r.instrumentId === "bank-a-deposit",
    );
    expect(bankARow?.monthlyIncomeDeltaNative).toBe(
      roundToCurrencyMinorUnits(-(1_000_000 * 0.125) / 12, "RUB"),
    );
    const bounded = await repo.queryMaturityEvents({
      upToDate: "2027-05-01",
    });
    expect(bounded.rows.every((r) => r.date <= "2027-05-01")).toBe(true);
    expect(bounded.rows.length).toBeGreaterThan(0);
    expect(bounded.rows.length).toBeLessThan(maturities.rows.length);

    await repo.recreate();
    expect(await repo.getMeta()).toBeNull();
    expect(await repo.queryFilterCounts()).toEqual({
      all: 0,
      deposits: 0,
      savings: 0,
      planned: 0,
    });
  });

  it("updates display currency and FX rates atomically without re-materializing", async () => {
    const repo = await openRepo("RUB", CANONICAL_FX_RATES);
    const instruments = createCanonicalPortfolioInstruments();
    const native120 = runNativePortfolioProjection({
      instruments,
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      horizonMonths: 120,
    });

    await repo.materializeProjection({
      engineVersion: PROJECTION_ENGINE_VERSION,
      simHash: "fx-test-hash",
      instruments,
      projection: native120,
      updatedAt: 1_700_000_000_123,
    });

    // upsert new display currency and fx rates without re-materializing projection tables
    const updatedFx: FxRateTable = {
      baseCurrency: "USD",
      rates: { USD: 1, RUB: 100 },
    };
    await repo.upsertFxRates({
      displayCurrency: "USD",
      fxRates: updatedFx,
    });

    const expectedUsd = runPortfolioProjection({
      instruments,
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      horizonMonths: 18,
      displayCurrency: "USD",
      fxRates: updatedFx,
    });

    expect(await repo.getMeta()).toEqual({
      engineVersion: PROJECTION_ENGINE_VERSION,
      simHash: "fx-test-hash",
      maxComputedMonths: 120,
      anchorDate: CANONICAL_ANCHOR_DATE,
      updatedAt: 1_700_000_000_123,
    });
    expect(await repo.queryFilterCounts()).toEqual({
      all: 7,
      deposits: 5,
      savings: 1,
      planned: 1,
    });

    const summary = await repo.queryPortfolioSummary();
    const expectedOpening =
      expectedUsd.openingSnapshot.metrics.inDisplayCurrency;
    expect(summary.displayCurrency).toBe("USD");
    expect(summary.totalActiveCapital).toBe(expectedOpening.activeBalance);
    expect(summary.monthlyPassiveIncome).toBe(expectedOpening.monthlyRunRate);
    expect(summary.weightedNominalRate).toBeCloseTo(
      expectedOpening.weightedAverageRate,
      12,
    );
    expect(summary.perCurrencyRates[0]?.currency).toBe("USD");

    const forecast = await repo.queryForecastSeries(18);
    expect(forecast.displayCurrency).toBe("USD");
    expect(forecast.rows[0].totalCapitalDisplay).toBe(
      expectedUsd.monthlySnapshots[0].metrics.inDisplayCurrency.totalCapital,
    );
    expect(forecast.rows[17].weightedRateDisplay).toBeCloseTo(
      expectedUsd.monthlySnapshots[17].metrics.inDisplayCurrency
        .weightedAverageRate,
      12,
    );

    const instResult = await repo.queryPortfolioInstruments();
    expect(instResult.displayCurrency).toBe("USD");
    const usdDeposit = instResult.rows.find(
      (r) => r.instrumentId === "bank-f-usd-deposit",
    );
    expect(usdDeposit?.openingBalanceDisplay).toBe(5_000);
    const bankA = instResult.rows.find(
      (r) => r.instrumentId === "bank-a-deposit",
    );
    expect(bankA?.openingBalanceDisplay).toBe(10_000);

    const maturities = await repo.queryMaturityEvents();
    expect(maturities.displayCurrency).toBe("USD");
    const bankCMaturity = maturities.rows.find(
      (r) => r.instrumentId === "bank-c-deposit",
    );
    expect(bankCMaturity?.principalDisplay).toBe(
      roundToCurrencyMinorUnits(
        (bankCMaturity?.principalNative ?? 0) / 100,
        "USD",
      ),
    );
  });

  it("returns empty structures with non-null displayCurrency for empty portfolio", async () => {
    const repo = await openRepo("USD", CANONICAL_FX_RATES);
    const nativeEmpty = runNativePortfolioProjection({
      instruments: [],
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      horizonMonths: 120,
    });

    await repo.materializeProjection({
      engineVersion: PROJECTION_ENGINE_VERSION,
      simHash: "empty-hash",
      instruments: [],
      projection: nativeEmpty,
    });

    expect(await repo.queryPortfolioSummary()).toEqual({
      displayCurrency: "USD",
      totalActiveCapital: 0,
      monthlyPassiveIncome: 0,
      weightedNominalRate: 0,
      idleCapital: 0,
      perCurrencyRates: [],
    });
    expect(await repo.queryForecastSeries(12)).toEqual({
      displayCurrency: "USD",
      rows: [],
    });
    expect(await repo.queryForecastSeries(0)).toEqual({
      displayCurrency: "USD",
      rows: [],
    });
    expect(await repo.queryPortfolioInstruments()).toEqual({
      displayCurrency: "USD",
      rows: [],
    });
    expect(await repo.queryFilterCounts()).toEqual({
      all: 0,
      deposits: 0,
      savings: 0,
      planned: 0,
    });
    expect(await repo.queryMaturityEvents()).toEqual({
      displayCurrency: "USD",
      rows: [],
    });
  });

  it("handles literal wildcard search and deterministic tie-breaking", async () => {
    const repo = await openRepo("RUB", CANONICAL_FX_RATES);
    const instruments: readonly ProjectionInstrument[] = [
      createTermDeposit({
        id: "inst-b",
        name: "Alpha_Test",
        currency: "RUB",
        balance: 100_000,
      }),
      createTermDeposit({
        id: "inst-a",
        name: "Alpha_Test",
        currency: "RUB",
        balance: 100_000,
      }),
      createTermDeposit({
        id: "inst-percent",
        name: "Promo 18% Deposit",
        currency: "RUB",
        balance: 100_000,
      }),
      createTermDeposit({
        id: "inst-180",
        name: "Promo 180 Deposit",
        currency: "RUB",
        balance: 90_000,
      }),
      createSavingsAccount({
        id: "inst-usd",
        name: "Reserve Account",
        currency: "USD",
        balance: 1_000,
      }),
    ];

    const native = runNativePortfolioProjection({
      instruments,
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 24,
    });
    await repo.materializeProjection({
      engineVersion: PROJECTION_ENGINE_VERSION,
      simHash: "search-tie-hash",
      instruments,
      projection: native,
    });

    // verify sql INSTR search matches literal "%" and "_" characters
    const pctMatch = await repo.queryPortfolioInstruments({ search: "18%" });
    expect(pctMatch.rows.map((r) => r.instrumentId)).toEqual(["inst-percent"]);

    const underscoreMatch = await repo.queryPortfolioInstruments({
      search: "_test",
    });
    expect(underscoreMatch.rows.map((r) => r.instrumentId)).toEqual([
      "inst-a",
      "inst-b",
    ]);

    const currencyMatch = await repo.queryPortfolioInstruments({
      search: "usd",
    });
    expect(currencyMatch.rows.map((r) => r.instrumentId)).toEqual(["inst-usd"]);

    const noMatch = await repo.queryPortfolioInstruments({
      search: "nonexistent-xyz",
    });
    expect(noMatch).toEqual({ displayCurrency: "RUB", rows: [] });

    const allOrdered = await repo.queryPortfolioInstruments();
    expect(allOrdered.rows.map((r) => r.instrumentId)).toEqual([
      "inst-a",
      "inst-b",
      "inst-percent",
      "inst-180",
      "inst-usd",
    ]);
  });

  it("materializes more than 50 instruments using chunked inserts and tracks cash flows", async () => {
    const repo = await openRepo("RUB", CANONICAL_FX_RATES);
    const instruments: ProjectionInstrument[] = [];
    for (let i = 0; i < 65; i += 1) {
      instruments.push(
        createSavingsAccount({
          id: `sav-${String(i).padStart(2, "0")}`,
          name: `Savings ${i}`,
          currency: i % 2 === 0 ? "RUB" : "USD",
          balance: 10_000 + i * 100,
        }),
      );
    }

    const cashFlowRules: readonly CashFlowRule[] = [
      {
        id: "cf-monthly-add",
        direction: "contribution",
        targetInstrumentId: "sav-00",
        amount: 5_000,
        schedule: {
          kind: "recurring",
          cadence: "monthly",
          startDate: "2026-02-10",
        },
      },
    ];

    const native = runNativePortfolioProjection({
      instruments,
      cashFlowRules,
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 12,
    });
    const full = runPortfolioProjection({
      instruments,
      cashFlowRules,
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 12,
      displayCurrency: "RUB",
      fxRates: CANONICAL_FX_RATES,
    });

    await repo.materializeProjection({
      engineVersion: PROJECTION_ENGINE_VERSION,
      simHash: "chunk-65-hash",
      instruments,
      projection: native,
    });

    const counts = await repo.queryFilterCounts();
    expect(counts).toEqual({
      all: 65,
      deposits: 0,
      savings: 65,
      planned: 0,
    });
    expect((await repo.queryPortfolioInstruments()).rows).toHaveLength(65);

    const series = await repo.queryForecastSeries(12);
    expect(series.rows).toHaveLength(12);
    const sumNetContrib = series.rows.reduce(
      (acc, row) => acc + row.netContributionsDisplay,
      0,
    );
    expect(sumNetContrib).toBe(
      full.totals.inDisplayCurrency.principal.netContributions,
    );
    expect(series.rows[11].investedCapitalDisplay).toBe(
      full.totals.inDisplayCurrency.principal.investedCapital,
    );
  });

  it("stores withdraw_fallback outcome and matches engine openingSnapshot lifecycle on boundary maturityDate", async () => {
    const repo = await openRepo("RUB", CANONICAL_FX_RATES);
    const anchorDate = "2026-01-01";
    const instruments: readonly ProjectionInstrument[] = [
      createTermDeposit({
        id: "dep-boundary-matured",
        name: "Boundary Deposit",
        currency: "RUB",
        balance: 100_000,
        annualRate: 0.12,
        startDate: "2025-01-01",
        balanceAnchorDate: "2025-01-01",
        maturityDate: anchorDate,
      }),
      createTermDeposit({
        id: "dep-fallback",
        name: "Fallback Deposit",
        currency: "RUB",
        balance: 120_000,
        annualRate: 0.12,
        startDate: anchorDate,
        balanceAnchorDate: anchorDate,
        maturityDate: "2026-04-01",
        maturityAction: {
          kind: "transfer",
          targetInstrumentId: "missing-target",
        },
      }),
    ];

    const native = runNativePortfolioProjection({
      instruments,
      calculationAnchorDate: anchorDate,
      horizonMonths: 12,
    });
    await repo.materializeProjection({
      engineVersion: PROJECTION_ENGINE_VERSION,
      simHash: "boundary-fallback-hash",
      instruments,
      projection: native,
    });

    const boundaryEngineStatus = native.openingSnapshot.instruments.find(
      (item) => item.id === "dep-boundary-matured",
    )?.status;
    const expectedBoundaryLifecycle =
      boundaryEngineStatus === "dormant" ? "planned" : boundaryEngineStatus;

    const instResult = await repo.queryPortfolioInstruments();
    const boundaryRow = instResult.rows.find(
      (row) => row.instrumentId === "dep-boundary-matured",
    );
    expect(expectedBoundaryLifecycle).toBeDefined();
    expect(boundaryRow?.status).toBe(expectedBoundaryLifecycle);

    const maturities = await repo.queryMaturityEvents();
    const fallbackRow = maturities.rows.find(
      (row) => row.instrumentId === "dep-fallback",
    );
    expect(fallbackRow).toBeDefined();
    expect(fallbackRow?.actionKind).toBe("withdraw_fallback");
    expect(fallbackRow?.monthlyIncomeDeltaNative).toBe(
      roundToCurrencyMinorUnits(-(120_000 * 0.12) / 12, "RUB"),
    );
  });
});
