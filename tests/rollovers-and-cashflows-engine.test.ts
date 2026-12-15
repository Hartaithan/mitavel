import { runPortfolioProjection } from "@/features/projection-engine/engine/portfolio-projection";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { MaturityEvent } from "@/features/projection-engine/models/maturity";
import type {
  PortfolioProjectionInput,
  PortfolioProjectionResult,
} from "@/features/projection-engine/models/portfolio-projection";
import type {
  InstrumentFinalState,
  InstrumentSnapshot,
  InterestPayoutEvent,
} from "@/features/projection-engine/models/simulation";
import { validateCashFlowRules } from "@/features/projection-engine/utils/cash-flow-schedule";
import { validateMaturityActions } from "@/features/projection-engine/utils/maturity-validation";
import { validateInterestRouting } from "@/features/projection-engine/utils/routing";
import type { FxRateTable } from "@/models/currency";
import {
  CANONICAL_ANCHOR_DATE,
  CANONICAL_DISPLAY_CURRENCY,
  CANONICAL_FX_RATES,
  CANONICAL_HORIZON_MONTHS,
  createCanonicalPortfolioInput,
  createCanonicalPortfolioInstruments,
} from "./fixtures/canonical-portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "./fixtures/instruments";

const findPayoutEvent = (
  result: PortfolioProjectionResult,
  sourceInstrumentId: InstrumentId,
  date: CalendarDate,
): InterestPayoutEvent | undefined =>
  result.events.payouts.find(
    (event) =>
      event.sourceInstrumentId === sourceInstrumentId && event.date === date,
  );

const findMaturityEvent = (
  result: PortfolioProjectionResult,
  sourceInstrumentId: InstrumentId,
  date: CalendarDate,
): MaturityEvent | undefined =>
  result.events.maturities.find(
    (event) =>
      event.sourceInstrumentId === sourceInstrumentId && event.date === date,
  );

const findSnapshotInstrument = (
  result: PortfolioProjectionResult,
  snapshotDate: CalendarDate,
  instrumentId: InstrumentId,
): InstrumentSnapshot | undefined =>
  result.monthlySnapshots
    .find((snapshot) => snapshot.date === snapshotDate)
    ?.instruments.find((instrument) => instrument.id === instrumentId);

const findFinalInstrument = (
  result: PortfolioProjectionResult,
  instrumentId: InstrumentId,
): InstrumentFinalState | undefined =>
  result.instruments.find((instrument) => instrument.id === instrumentId);

describe("rollovers-and-cashflows-engine canonical 18-month integration", () => {
  let baseInput: PortfolioProjectionInput;
  let inputSnapshot: string;
  let firstRun: PortfolioProjectionResult;
  let secondRun: PortfolioProjectionResult;

  beforeAll(() => {
    baseInput = createCanonicalPortfolioInput();
    inputSnapshot = JSON.stringify(baseInput);
    firstRun = runPortfolioProjection(baseInput);
    secondRun = runPortfolioProjection(baseInput);
  });

  it("passes static validation, runs deterministically with zero warnings, and preserves input immutability", () => {
    const routingValidation = validateInterestRouting(baseInput.instruments);
    const maturityValidation = validateMaturityActions(
      baseInput.instruments,
      baseInput.calculationAnchorDate,
    );
    const cashFlowValidation = validateCashFlowRules([], baseInput.instruments);

    expect(routingValidation.valid).toBe(true);
    expect(routingValidation.errors).toEqual([]);
    expect(maturityValidation.valid).toBe(true);
    expect(maturityValidation.errors).toEqual([]);
    expect(cashFlowValidation.valid).toBe(true);
    expect(cashFlowValidation.errors).toEqual([]);

    expect(firstRun).toEqual(secondRun);
    expect(JSON.stringify(baseInput)).toBe(inputSnapshot);
    expect(firstRun.warnings).toEqual([]);
    expect(firstRun.calculationAnchorDate).toBe(CANONICAL_ANCHOR_DATE);
    expect(firstRun.endDate).toBe("2028-04-01");
    expect(firstRun.horizonMonths).toBe(CANONICAL_HORIZON_MONTHS);
    expect(firstRun.displayCurrency).toBe(CANONICAL_DISPLAY_CURRENCY);
    expect(firstRun.fxRates).toEqual(CANONICAL_FX_RATES);
    expect(firstRun.monthlySnapshots).toHaveLength(CANONICAL_HORIZON_MONTHS);
    expect(firstRun.monthlySnapshots[0]?.date).toBe("2026-10-31");
    expect(firstRun.monthlySnapshots[17]?.date).toBe("2028-03-31");
  });

  it("matches opening snapshot capital across native currencies and display currency", () => {
    const { openingSnapshot } = firstRun;

    expect(openingSnapshot.date).toBe("2026-10-01");
    expect(openingSnapshot.metrics.inDisplayCurrency.activeBalance).toBe(
      4_500_000,
    );
    expect(
      openingSnapshot.metrics.inDisplayCurrency.cumulativeIdleCapital,
    ).toBe(0);
    expect(openingSnapshot.metrics.inDisplayCurrency.totalCapital).toBe(
      4_500_000,
    );

    expect(openingSnapshot.metrics.byCurrency.RUB?.activeBalance).toBe(
      4_050_000,
    );
    expect(openingSnapshot.metrics.byCurrency.RUB?.cumulativeIdleCapital).toBe(
      0,
    );
    expect(openingSnapshot.metrics.byCurrency.RUB?.totalCapital).toBe(
      4_050_000,
    );

    expect(openingSnapshot.metrics.byCurrency.USD?.activeBalance).toBe(5_000);
    expect(openingSnapshot.metrics.byCurrency.USD?.cumulativeIdleCapital).toBe(
      0,
    );
    expect(openingSnapshot.metrics.byCurrency.USD?.totalCapital).toBe(5_000);

    // RUB opening weightedAverageRate: (1M*0.125 + 1M*0.13 + 1M*0.132 + 1M*0.12 + 50k*0.122) / 4,050,000
    expect(
      openingSnapshot.metrics.byCurrency.RUB?.weightedAverageRate,
    ).toBeCloseTo(513_100 / 4_050_000, 12);
    expect(
      openingSnapshot.metrics.byCurrency.USD?.weightedAverageRate,
    ).toBeCloseTo(0.045, 12);
    // Display RUB at 90: (513,100 + 450,000 * 0.045) / 4,500,000
    expect(
      openingSnapshot.metrics.inDisplayCurrency.weightedAverageRate,
    ).toBeCloseTo(533_350 / 4_500_000, 12);
  });

  it("verifies independent reference payout and rollover checkpoints for Bank A, Bank C, Bank C Rollover, and Bank F USD", () => {
    // Bank A Oct 2026 payout (1,000,000 * 0.125 * 31 / 365 = 10,616.44)
    const bankAOctPayout = findPayoutEvent(
      firstRun,
      "bank-a-deposit",
      "2026-10-31",
    );
    expect(bankAOctPayout).toMatchObject({
      currency: "RUB",
      amount: 10_616.44,
      routingOutcome: "transfer",
      targetInstrumentId: "bank-e-savings",
      isMaturityPayout: false,
    });

    // Bank C total paid interest (33,271.24 RUB), single 2026-12-31 payout, and rollover to successor
    expect(findFinalInstrument(firstRun, "bank-c-deposit")?.totalPaid).toBe(
      33_271.24,
    );
    const bankCDec31Payouts = firstRun.events.payouts.filter(
      (event) =>
        event.sourceInstrumentId === "bank-c-deposit" &&
        event.date === "2026-12-31",
    );
    expect(bankCDec31Payouts).toHaveLength(1);
    expect(bankCDec31Payouts[0]).toMatchObject({
      isMaturityPayout: true,
      routingOutcome: "transfer",
      targetInstrumentId: "bank-e-savings",
    });

    const bankCRolloverEvent = findMaturityEvent(
      firstRun,
      "bank-c-deposit",
      "2026-12-31",
    );
    expect(bankCRolloverEvent).toEqual({
      date: "2026-12-31",
      sourceInstrumentId: "bank-c-deposit",
      currency: "RUB",
      actionKind: "rollover",
      outcome: "rollover",
      targetInstrumentId: "bank-c-rollover-deposit",
      totalPrincipal: 1_000_000,
      movedAmount: 1_000_000,
      withdrawnAmount: 0,
    });

    // Bank C Rollover Deposit: 0 before 2026-12-31, 1,000,000 on 2026-12-31, Jan 2027 payout 8,917.81, matures 2027-09-30
    expect(
      findSnapshotInstrument(firstRun, "2026-10-31", "bank-c-rollover-deposit"),
    ).toMatchObject({ status: "dormant", balance: 0 });
    expect(
      findSnapshotInstrument(firstRun, "2026-11-30", "bank-c-rollover-deposit"),
    ).toMatchObject({ status: "dormant", balance: 0 });
    expect(
      findSnapshotInstrument(firstRun, "2026-12-31", "bank-c-rollover-deposit"),
    ).toMatchObject({ status: "active", balance: 1_000_000 });

    const rolloverJanPayout = findPayoutEvent(
      firstRun,
      "bank-c-rollover-deposit",
      "2027-01-31",
    );
    expect(rolloverJanPayout).toMatchObject({
      currency: "RUB",
      amount: 8_917.81,
      routingOutcome: "transfer",
      targetInstrumentId: "bank-e-savings",
      isMaturityPayout: false,
    });

    const rolloverMaturityEvent = findMaturityEvent(
      firstRun,
      "bank-c-rollover-deposit",
      "2027-09-30",
    );
    expect(rolloverMaturityEvent).toEqual({
      date: "2027-09-30",
      sourceInstrumentId: "bank-c-rollover-deposit",
      currency: "RUB",
      actionKind: "withdraw",
      outcome: "withdraw",
      totalPrincipal: 1_000_000,
      movedAmount: 0,
      withdrawnAmount: 1_000_000,
    });

    // Bank F USD Deposit: Oct 2026 payout 19.11 USD, self-compounding, matures 2027-06-30 with withdraw
    const bankFOctPayout = findPayoutEvent(
      firstRun,
      "bank-f-usd-deposit",
      "2026-10-31",
    );
    expect(bankFOctPayout).toMatchObject({
      currency: "USD",
      amount: 19.11,
      routingOutcome: "capitalize",
      isMaturityPayout: false,
    });
    expect(bankFOctPayout?.targetInstrumentId).toBeUndefined();

    const bankFMaturityEvent = findMaturityEvent(
      firstRun,
      "bank-f-usd-deposit",
      "2027-06-30",
    );
    expect(bankFMaturityEvent).toMatchObject({
      date: "2027-06-30",
      sourceInstrumentId: "bank-f-usd-deposit",
      currency: "USD",
      actionKind: "withdraw",
      outcome: "withdraw",
      movedAmount: 0,
    });
    expect(bankFMaturityEvent?.withdrawnAmount).toBeGreaterThan(5_000);
  });

  it("preserves capital across all maturities and tracks ending active and idle totals", () => {
    const termDepositIds: readonly InstrumentId[] = [
      "bank-a-deposit",
      "bank-b-deposit",
      "bank-c-deposit",
      "bank-c-rollover-deposit",
      "bank-d-deposit",
      "bank-f-usd-deposit",
    ];

    for (const id of termDepositIds) {
      expect(findFinalInstrument(firstRun, id)).toMatchObject({
        status: "matured",
        balance: 0,
      });
    }

    expect(findFinalInstrument(firstRun, "bank-e-savings")).toMatchObject({
      status: "active",
    });

    expect(firstRun.totals.byCurrency.RUB?.endingCapital.idle).toBe(4_000_000);
    expect(
      firstRun.totals.byCurrency.USD?.endingCapital.idle ?? 0,
    ).toBeGreaterThan(5_000);

    // After Bank F USD matures with withdraw on 2027-06-30, USD activeBalance is 0 -> weightedAverageRate is 0
    const finalSnapshot = firstRun.monthlySnapshots[17];
    expect(finalSnapshot?.metrics.byCurrency.USD?.activeBalance).toBe(0);
    expect(finalSnapshot?.metrics.byCurrency.USD?.weightedAverageRate).toBe(0);
    // Only bank-e-savings (0.122) remains active at final month
    expect(
      finalSnapshot?.metrics.byCurrency.RUB?.weightedAverageRate,
    ).toBeCloseTo(0.122, 12);
    expect(
      finalSnapshot?.metrics.inDisplayCurrency.weightedAverageRate,
    ).toBeCloseTo(0.122, 12);

    expect(firstRun.totals.byCurrency.RUB?.principal).toEqual({
      openingCapital: 4_050_000,
      netContributions: 0,
      investedCapital: 4_050_000,
    });
    expect(firstRun.totals.byCurrency.USD?.principal).toEqual({
      openingCapital: 5_000,
      netContributions: 0,
      investedCapital: 5_000,
    });
    expect(firstRun.totals.inDisplayCurrency.principal).toEqual({
      openingCapital: 4_500_000,
      netContributions: 0,
      investedCapital: 4_500_000,
    });

    // verify totalCapital never drops across opening and all monthly snapshots
    let prevDisplayCapital =
      firstRun.openingSnapshot.metrics.inDisplayCurrency.totalCapital;
    let prevRubCapital =
      firstRun.openingSnapshot.metrics.byCurrency.RUB?.totalCapital ?? 0;
    let prevUsdCapital =
      firstRun.openingSnapshot.metrics.byCurrency.USD?.totalCapital ?? 0;

    for (const snapshot of firstRun.monthlySnapshots) {
      const displayCapital = snapshot.metrics.inDisplayCurrency.totalCapital;
      const rubCapital = snapshot.metrics.byCurrency.RUB?.totalCapital ?? 0;
      const usdCapital = snapshot.metrics.byCurrency.USD?.totalCapital ?? 0;

      expect(displayCapital).toBeGreaterThanOrEqual(prevDisplayCapital);
      expect(rubCapital).toBeGreaterThanOrEqual(prevRubCapital);
      expect(usdCapital).toBeGreaterThanOrEqual(prevUsdCapital);

      prevDisplayCapital = displayCapital;
      prevRubCapital = rubCapital;
      prevUsdCapital = usdCapital;
    }
  });

  it("updates only inDisplayCurrency when switching displayCurrency or FX rates while keeping native byCurrency and balances identical", () => {
    const usdDisplayResult = runPortfolioProjection({
      ...baseInput,
      displayCurrency: "USD",
    });

    const fxRate100Table: FxRateTable = {
      baseCurrency: "USD",
      rates: {
        USD: 1,
        RUB: 100,
      },
    };
    const fxRate100Result = runPortfolioProjection({
      ...baseInput,
      displayCurrency: "RUB",
      fxRates: fxRate100Table,
    });

    expect(usdDisplayResult.displayCurrency).toBe("USD");
    expect(usdDisplayResult.instruments).toEqual(firstRun.instruments);
    expect(usdDisplayResult.openingSnapshot.metrics.byCurrency).toEqual(
      firstRun.openingSnapshot.metrics.byCurrency,
    );
    expect(
      usdDisplayResult.monthlySnapshots.map((s) => s.metrics.byCurrency),
    ).toEqual(firstRun.monthlySnapshots.map((s) => s.metrics.byCurrency));
    expect(usdDisplayResult.totals.byCurrency).toEqual(
      firstRun.totals.byCurrency,
    );
    expect(
      usdDisplayResult.openingSnapshot.metrics.inDisplayCurrency.totalCapital,
    ).toBe(50_000);

    expect(fxRate100Result.fxRates).toEqual(fxRate100Table);
    expect(fxRate100Result.instruments).toEqual(firstRun.instruments);
    expect(fxRate100Result.openingSnapshot.metrics.byCurrency).toEqual(
      firstRun.openingSnapshot.metrics.byCurrency,
    );
    expect(
      fxRate100Result.monthlySnapshots.map((s) => s.metrics.byCurrency),
    ).toEqual(firstRun.monthlySnapshots.map((s) => s.metrics.byCurrency));
    expect(fxRate100Result.totals.byCurrency).toEqual(
      firstRun.totals.byCurrency,
    );
    expect(
      fxRate100Result.openingSnapshot.metrics.inDisplayCurrency.totalCapital,
    ).toBe(4_550_000);
    expect(
      fxRate100Result.openingSnapshot.metrics.inDisplayCurrency
        .weightedAverageRate,
    ).toBeCloseTo(535_600 / 4_550_000, 12);
    expect(fxRate100Result.totals.inDisplayCurrency.principal).toEqual({
      openingCapital: 4_550_000,
      netContributions: 0,
      investedCapital: 4_550_000,
    });
    expect(usdDisplayResult.totals.inDisplayCurrency.principal).toEqual({
      openingCapital: 50_000,
      netContributions: 0,
      investedCapital: 50_000,
    });
  });

  it("produces deeply equal results across reversed and interleaved instrument orderings", () => {
    const baseInstruments = createCanonicalPortfolioInstruments();
    const reversed: readonly ProjectionInstrument[] = [
      ...baseInstruments,
    ].reverse();
    const interleaved: readonly ProjectionInstrument[] = [
      baseInstruments[3],
      baseInstruments[6],
      baseInstruments[1],
      baseInstruments[4],
      baseInstruments[0],
      baseInstruments[5],
      baseInstruments[2],
    ];

    const reversedRun = runPortfolioProjection({
      ...baseInput,
      instruments: reversed,
    });
    const interleavedRun = runPortfolioProjection({
      ...baseInput,
      instruments: interleaved,
    });

    expect(reversedRun).toEqual(firstRun);
    expect(interleavedRun).toEqual(firstRun);
  });

  it("completes canonical 18-month portfolio projection within 500 ms smoke threshold", () => {
    const startMs = performance.now();
    const timedResult = runPortfolioProjection(createCanonicalPortfolioInput());
    const elapsedMs = performance.now() - startMs;

    expect(timedResult.monthlySnapshots).toHaveLength(CANONICAL_HORIZON_MONTHS);
    expect(elapsedMs).toBeLessThan(500);
  });

  it("tracks weightedAverageRate across maturities and separates principal from interest with active cash flows across FX/displayCurrency changes", () => {
    const rubDep = createTermDeposit({
      id: "dep-rub",
      currency: "RUB",
      balance: 200_000,
      annualRate: 0.14,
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
      annualRate: 0.08,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const usdDep = createTermDeposit({
      id: "dep-usd",
      currency: "USD",
      balance: 1_000,
      annualRate: 0.05,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-02-20",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "withdraw" },
    });
    const usdSav = createSavingsAccount({
      id: "sav-usd",
      currency: "USD",
      balance: 1_000,
      annualRate: 0.03,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const cashFlowRules: readonly CashFlowRule[] = [
      {
        id: "cf-rub-contrib",
        direction: "contribution",
        targetInstrumentId: "sav-rub",
        amount: 50_000,
        schedule: { kind: "one_off", date: "2026-01-10" },
      },
      {
        id: "cf-rub-withdraw",
        direction: "withdrawal",
        targetInstrumentId: "sav-rub",
        amount: 20_000,
        schedule: { kind: "one_off", date: "2026-02-10" },
      },
      {
        id: "cf-usd-contrib",
        direction: "contribution",
        targetInstrumentId: "sav-usd",
        amount: 500,
        schedule: { kind: "one_off", date: "2026-01-15" },
      },
      {
        id: "cf-usd-withdraw",
        direction: "withdrawal",
        targetInstrumentId: "sav-usd",
        amount: 100,
        schedule: { kind: "one_off", date: "2026-02-25" },
      },
    ];

    const baseProjectionInput: PortfolioProjectionInput = {
      instruments: [rubDep, rubSav, usdDep, usdSav],
      cashFlowRules,
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 2,
      displayCurrency: "RUB",
      fxRates: CANONICAL_FX_RATES,
    };

    const rubAt90 = runPortfolioProjection(baseProjectionInput);

    // Opening: RUB (200k*0.14 + 100k*0.08)/300k = 0.12; USD (1k*0.05 + 1k*0.03)/2k = 0.04
    expect(
      rubAt90.openingSnapshot.metrics.byCurrency.RUB?.weightedAverageRate,
    ).toBeCloseTo(0.12, 12);
    expect(
      rubAt90.openingSnapshot.metrics.byCurrency.USD?.weightedAverageRate,
    ).toBeCloseTo(0.04, 12);
    // Display RUB at 90: (300k*0.12 + 180k*0.04)/480k = 43,200 / 480,000 = 0.09
    expect(
      rubAt90.openingSnapshot.metrics.inDisplayCurrency.weightedAverageRate,
    ).toBeCloseTo(0.09, 12);

    // After Feb maturities (withdraw), only sav-rub (0.08) and sav-usd (0.03) remain active
    const febSnapshot = rubAt90.monthlySnapshots[1];
    expect(
      febSnapshot?.metrics.byCurrency.RUB?.weightedAverageRate,
    ).toBeCloseTo(0.08, 12);
    expect(
      febSnapshot?.metrics.byCurrency.USD?.weightedAverageRate,
    ).toBeCloseTo(0.03, 12);

    // Principal separated from capitalized and withdrawn interest
    expect(rubAt90.totals.byCurrency.RUB?.principal).toEqual({
      openingCapital: 300_000,
      netContributions: 30_000,
      investedCapital: 330_000,
    });
    expect(rubAt90.totals.byCurrency.USD?.principal).toEqual({
      openingCapital: 2_000,
      netContributions: 400,
      investedCapital: 2_400,
    });
    expect(rubAt90.totals.inDisplayCurrency.principal).toEqual({
      openingCapital: 480_000,
      netContributions: 66_000,
      investedCapital: 546_000,
    });
    expect(rubAt90.totals.inDisplayCurrency.interest.paid).toBeGreaterThan(0);
    // Ending capital exceeds investedCapital by capitalized interest only (withdrawn interest leaves portfolio)
    expect(
      rubAt90.totals.inDisplayCurrency.endingCapital.total,
    ).toBeGreaterThan(
      rubAt90.totals.inDisplayCurrency.principal.investedCapital,
    );

    const fxAt100: FxRateTable = {
      baseCurrency: "USD",
      rates: { USD: 1, RUB: 100 },
    };
    const usdAt100 = runPortfolioProjection({
      ...baseProjectionInput,
      displayCurrency: "USD",
      fxRates: fxAt100,
    });

    expect(usdAt100.totals.byCurrency).toEqual(rubAt90.totals.byCurrency);
    expect(usdAt100.openingSnapshot.metrics.byCurrency).toEqual(
      rubAt90.openingSnapshot.metrics.byCurrency,
    );
    // Display at FX 100: (300k*0.12 + 200k*0.04)/500k = 44,000 / 500,000 = 0.088
    expect(
      usdAt100.openingSnapshot.metrics.inDisplayCurrency.weightedAverageRate,
    ).toBeCloseTo(0.088, 12);
    expect(usdAt100.totals.inDisplayCurrency.principal).toEqual({
      openingCapital: 5_000,
      netContributions: 700,
      investedCapital: 5_700,
    });
  });
});
