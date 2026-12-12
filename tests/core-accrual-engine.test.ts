/// <reference types="node" />
import { runAccrualEngine } from "@/features/projection-engine/engine/accrual-engine";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type {
  AccrualEngineInput,
  AccrualEngineResult,
  InterestPayoutEvent,
} from "@/features/projection-engine/models/simulation";
import { validateInterestRouting } from "@/features/projection-engine/utils/routing";
import type { CurrencyCode } from "@/models/currency";
import { roundToCurrencyMinorUnits } from "@/utils/currency";
import { readdirSync, readFileSync } from "fs";
import path from "path";
import {
  createSavingsAccount,
  createTermDeposit,
} from "./fixtures/instruments";

const PROJECTION_ENGINE_DIR = path.resolve(
  __dirname,
  "../src/features/projection-engine",
);

const expectedInterest = (
  principal: number,
  annualRate: number,
  days: number,
  yearDays = 365,
  currency: CurrencyCode = "RUB",
): number =>
  roundToCurrencyMinorUnits(
    (principal * annualRate * days) / yearDays,
    currency,
  );

const findPayout = (
  result: AccrualEngineResult,
  sourceInstrumentId: string,
  date: string,
): InterestPayoutEvent | undefined =>
  result.payoutEvents.find(
    (event) =>
      event.sourceInstrumentId === sourceInstrumentId && event.date === date,
  );

const collectEngineSourceFiles = (dirPath: string): string[] => {
  const entries = readdirSync(dirPath, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectEngineSourceFiles(fullPath));
    } else if (
      entry.isFile() &&
      (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx"))
    ) {
      files.push(fullPath);
    }
  }

  return files.sort();
};

const createCanonicalAccrualPortfolio = (): readonly ProjectionInstrument[] => [
  createTermDeposit({
    id: "bank-a-deposit",
    name: "Bank A Deposit",
    currency: "RUB",
    balance: 1_000_000,
    annualRate: 0.125,
    startDate: "2026-04-30",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2027-04-30",
    payoutSchedule: { kind: "last_day_of_month" },
    interestRouting: { kind: "transfer", targetInstrumentId: "bank-e-savings" },
  }),
  createTermDeposit({
    id: "bank-b-deposit",
    name: "Bank B Deposit",
    currency: "RUB",
    balance: 1_000_000,
    annualRate: 0.13,
    startDate: "2026-05-15",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2027-05-15",
    payoutSchedule: { kind: "last_day_of_month" },
    interestRouting: { kind: "transfer", targetInstrumentId: "bank-e-savings" },
  }),
  createTermDeposit({
    id: "bank-c-deposit",
    name: "Bank C Deposit",
    currency: "RUB",
    balance: 1_000_000,
    annualRate: 0.132,
    startDate: "2026-06-30",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2026-12-31",
    payoutSchedule: { kind: "last_day_of_month" },
    interestRouting: { kind: "transfer", targetInstrumentId: "bank-e-savings" },
  }),
  createTermDeposit({
    id: "bank-d-deposit",
    name: "Bank D Deposit",
    currency: "RUB",
    balance: 1_000_000,
    annualRate: 0.12,
    startDate: "2026-05-10",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2027-11-10",
    payoutSchedule: { kind: "first_day_of_month" },
    interestRouting: { kind: "transfer", targetInstrumentId: "bank-e-savings" },
  }),
  createSavingsAccount({
    id: "bank-e-savings",
    name: "Bank E Savings Account",
    currency: "RUB",
    balance: 50_000,
    annualRate: 0.122,
    startDate: "2026-01-01",
    balanceAnchorDate: "2026-10-01",
    accrualBasis: "daily_balance",
    payoutSchedule: { kind: "first_day_of_month" },
    capabilities: { replenishable: true, partialWithdrawalAllowed: true },
    interestRouting: { kind: "capitalize" },
  }),
  createTermDeposit({
    id: "bank-f-usd-deposit",
    name: "Bank F USD Deposit",
    currency: "USD",
    balance: 5_000,
    annualRate: 0.045,
    startDate: "2026-06-30",
    balanceAnchorDate: "2026-10-01",
    maturityDate: "2027-06-30",
    payoutSchedule: { kind: "last_day_of_month" },
    interestRouting: { kind: "capitalize" },
  }),
];

describe("anonymized multi-deposit-to-savings routing", () => {
  describe("canonical 18-month multi-deposit portfolio", () => {
    let instruments: readonly ProjectionInstrument[];
    let inputSnapshot: string;
    let firstRun: AccrualEngineResult;
    let secondRun: AccrualEngineResult;

    beforeAll(() => {
      instruments = createCanonicalAccrualPortfolio();
      inputSnapshot = JSON.stringify(instruments);
      const engineInput: AccrualEngineInput = {
        instruments,
        calculationAnchorDate: "2026-10-01",
        horizonMonths: 18,
      };
      firstRun = runAccrualEngine(engineInput);
      secondRun = runAccrualEngine(engineInput);
    });

    it("passes routing validation, runs deterministically, and preserves input immutability", () => {
      const validation = validateInterestRouting(instruments);
      expect(validation.valid).toBe(true);
      expect(validation.errors).toEqual([]);
      expect(firstRun).toEqual(secondRun);
      expect(JSON.stringify(instruments)).toBe(inputSnapshot);
      expect(firstRun.endDate).toBe("2028-04-01");
      expect(firstRun.warnings).toEqual([]);
    });

    it("emits exact October 2026 and November 1 payouts without same-day accrual on Phase 3 transfers", () => {
      const octoberPayouts = firstRun.payoutEvents.filter(
        (event) => event.date === "2026-10-31",
      );
      expect(octoberPayouts.map((event) => event.sourceInstrumentId)).toEqual([
        "bank-a-deposit",
        "bank-b-deposit",
        "bank-c-deposit",
        "bank-f-usd-deposit",
      ]);

      expect(findPayout(firstRun, "bank-a-deposit", "2026-10-31")?.amount).toBe(
        expectedInterest(1_000_000, 0.125, 31),
      );
      expect(findPayout(firstRun, "bank-b-deposit", "2026-10-31")?.amount).toBe(
        expectedInterest(1_000_000, 0.13, 31),
      );
      expect(findPayout(firstRun, "bank-c-deposit", "2026-10-31")?.amount).toBe(
        expectedInterest(1_000_000, 0.132, 31),
      );

      // bank-e-savings 2026-11-01 payout reflects only its 50,000 opening balance
      expect(findPayout(firstRun, "bank-e-savings", "2026-11-01")?.amount).toBe(
        expectedInterest(50_000, 0.122, 31),
      );
      expect(findPayout(firstRun, "bank-d-deposit", "2026-11-01")?.amount).toBe(
        expectedInterest(1_000_000, 0.12, 31),
      );
    });

    it("emits single maturity payouts on month-end and mid-month maturity dates", () => {
      const bankCMaturityPayouts = firstRun.payoutEvents.filter(
        (event) =>
          event.sourceInstrumentId === "bank-c-deposit" &&
          event.date === "2026-12-31",
      );
      expect(bankCMaturityPayouts).toHaveLength(1);
      expect(bankCMaturityPayouts[0]?.isMaturityPayout).toBe(true);

      const bankBMaturity = findPayout(
        firstRun,
        "bank-b-deposit",
        "2027-05-15",
      );
      expect(bankBMaturity?.isMaturityPayout).toBe(true);
      expect(bankBMaturity?.routingOutcome).toBe("transfer");
      expect(bankBMaturity?.targetInstrumentId).toBe("bank-e-savings");

      const bankDMaturity = findPayout(
        firstRun,
        "bank-d-deposit",
        "2027-11-10",
      );
      expect(bankDMaturity?.isMaturityPayout).toBe(true);
      expect(bankDMaturity?.routingOutcome).toBe("transfer");
    });

    it("records 18 monthly snapshots, final statuses, and routed totals", () => {
      expect(firstRun.monthlySnapshots).toHaveLength(18);
      expect(firstRun.monthlySnapshots[0]?.date).toBe("2026-10-31");
      expect(firstRun.monthlySnapshots[17]?.date).toBe("2028-03-31");

      const finalById = new Map(
        firstRun.instruments.map((inst) => [inst.id, inst]),
      );
      expect(finalById.get("bank-a-deposit")?.status).toBe("matured");
      expect(finalById.get("bank-b-deposit")?.status).toBe("matured");
      expect(finalById.get("bank-c-deposit")?.status).toBe("matured");
      expect(finalById.get("bank-d-deposit")?.status).toBe("matured");
      expect(finalById.get("bank-f-usd-deposit")?.status).toBe("matured");
      expect(finalById.get("bank-e-savings")?.status).toBe("active");

      const totalRubRoutedToSavings = firstRun.payoutEvents
        .filter(
          (event) =>
            event.routingOutcome === "transfer" &&
            event.targetInstrumentId === "bank-e-savings",
        )
        .reduce((sum, event) => sum + event.amount, 0);
      expect(totalRubRoutedToSavings).toBe(firstRun.totals.totalRouted);
      expect(finalById.get("bank-e-savings")?.balance).toBeGreaterThan(
        50_000 + totalRubRoutedToSavings,
      );
    });
  });

  it("includes first-day transfers in min_monthly_balance opening minimum while ignoring mid-month transfers", () => {
    const savMin = createSavingsAccount({
      id: "sav-min",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.12,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      accrualBasis: "min_monthly_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      capabilities: { replenishable: true, partialWithdrawalAllowed: true },
      interestRouting: { kind: "capitalize" },
    });
    const depFirst = createTermDeposit({
      id: "dep-first",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-02-01",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-min" },
    });
    const depMid = createTermDeposit({
      id: "dep-mid",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-02-01",
      payoutSchedule: { kind: "day_of_month", day: 15 },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-min" },
    });

    const result = runAccrualEngine({
      instruments: [savMin, depFirst, depMid],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 3,
    });

    // phase 1 accrues 2026-10-15 before phase 2 pays out (15 active days in October)
    const octMidTransfer = expectedInterest(100_000, 0.12, 15);
    const nov1SavPayout = expectedInterest(50_000, 0.12, 31);
    const nov1FirstTransfer = expectedInterest(100_000, 0.12, 31);

    const expectedNovMinBalance = roundToCurrencyMinorUnits(
      50_000 + octMidTransfer + nov1SavPayout + nov1FirstTransfer,
      "RUB",
    );
    const expectedDec1SavPayout = expectedInterest(
      expectedNovMinBalance,
      0.12,
      30,
    );

    expect(findPayout(result, "sav-min", "2026-12-01")?.amount).toBe(
      expectedDec1SavPayout,
    );
  });
});

describe("leap-year transitions", () => {
  it("switches day-count denominator from 365 to 366, splits cross-year periods, and clamps day 31 to 2028-02-29", () => {
    const depLeap = createTermDeposit({
      id: "dep-leap",
      currency: "RUB",
      balance: 1_000_000,
      annualRate: 0.12,
      startDate: "2027-11-30",
      balanceAnchorDate: "2027-12-01",
      maturityDate: "2028-03-31",
      payoutSchedule: { kind: "day_of_month", day: 31 },
      interestRouting: { kind: "withdraw" },
    });
    const depCrossYear = createTermDeposit({
      id: "dep-cross-year",
      currency: "RUB",
      balance: 1_000_000,
      annualRate: 0.12,
      startDate: "2027-11-15",
      balanceAnchorDate: "2027-12-01",
      maturityDate: "2028-02-15",
      payoutSchedule: { kind: "day_of_month", day: 15 },
      interestRouting: { kind: "withdraw" },
    });
    const depBoundary = createTermDeposit({
      id: "dep-boundary",
      currency: "RUB",
      balance: 1_000_000,
      annualRate: 0.12,
      startDate: "2027-12-31",
      balanceAnchorDate: "2027-12-31",
      maturityDate: "2028-01-02",
      payoutSchedule: { kind: "at_maturity" },
      interestRouting: { kind: "withdraw" },
    });

    const result = runAccrualEngine({
      instruments: [depLeap, depCrossYear, depBoundary],
      calculationAnchorDate: "2027-12-01",
      horizonMonths: 4,
    });

    const leapPayoutDates = result.payoutEvents
      .filter((event) => event.sourceInstrumentId === "dep-leap")
      .map((event) => event.date);
    expect(leapPayoutDates).toEqual([
      "2027-12-31",
      "2028-01-31",
      "2028-02-29",
      "2028-03-31",
    ]);

    expect(findPayout(result, "dep-leap", "2027-12-31")?.amount).toBe(
      expectedInterest(1_000_000, 0.12, 31, 365),
    );
    expect(findPayout(result, "dep-leap", "2028-02-29")?.amount).toBe(
      expectedInterest(1_000_000, 0.12, 29, 366),
    );

    // 2027-12-16..2027-12-31 (16 days / 365) + 2028-01-01..2028-01-15 (15 days / 366)
    expect(findPayout(result, "dep-cross-year", "2028-01-15")?.amount).toBe(
      roundToCurrencyMinorUnits(
        1_000_000 * 0.12 * (16 / 365 + 15 / 366),
        "RUB",
      ),
    );

    expect(findPayout(result, "dep-boundary", "2028-01-02")?.amount).toBe(
      expectedInterest(1_000_000, 0.12, 2, 366),
    );
  });
});

describe("permutation invariance", () => {
  it("produces deeply equal results across different input array orderings", () => {
    const base = createCanonicalAccrualPortfolio();
    const reversed = [...base].reverse();
    const interleaved: ProjectionInstrument[] = [
      base[4],
      base[2],
      base[0],
      base[5],
      base[1],
      base[3],
    ];

    const baselineResult = runAccrualEngine({
      instruments: base,
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 18,
    });
    const reversedResult = runAccrualEngine({
      instruments: reversed,
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 18,
    });
    const interleavedResult = runAccrualEngine({
      instruments: interleaved,
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 18,
    });

    expect(reversedResult).toEqual(baselineResult);
    expect(interleavedResult).toEqual(baselineResult);
  });
});

describe("roll-forward isolation and routing fallbacks", () => {
  it("isolates roll-forward history and avoids double-crediting an already-anchored target", () => {
    const savTarget = createSavingsAccount({
      id: "sav-target",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.1,
      startDate: "2026-08-01",
      balanceAnchorDate: "2026-10-01",
      accrualBasis: "daily_balance",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const depEndOfMonth = createTermDeposit({
      id: "dep-eom",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-08-01",
      balanceAnchorDate: "2026-09-01",
      maturityDate: "2027-01-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-target" },
    });
    const depFirstOfMonth = createTermDeposit({
      id: "dep-fom",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-08-01",
      balanceAnchorDate: "2026-09-01",
      maturityDate: "2027-01-01",
      payoutSchedule: { kind: "first_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-target" },
    });
    const depCapitalize = createTermDeposit({
      id: "dep-cap",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-08-01",
      balanceAnchorDate: "2026-09-01",
      maturityDate: "2027-01-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });

    const result = runAccrualEngine({
      instruments: [savTarget, depEndOfMonth, depFirstOfMonth, depCapitalize],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 2,
    });

    // no historical September events leak into projection output
    expect(
      result.payoutEvents.every((event) => event.date >= "2026-10-01"),
    ).toBe(true);

    // 2026-10-01 payout from dep-fom is credited to sav-target
    const oct1DepFom = findPayout(result, "dep-fom", "2026-10-01");
    const septemberInterest = expectedInterest(100_000, 0.12, 30);
    expect(oct1DepFom?.amount).toBe(septemberInterest);
    expect(oct1DepFom?.routingOutcome).toBe("transfer");

    // sav-target 2026-10-31 snapshot excludes dep-eom's 2026-09-30 payout
    const savAfterOct = result.monthlySnapshots.find(
      (snap) => snap.date === "2026-10-31",
    );
    const savOct31Balance = savAfterOct?.instruments.find(
      (inst) => inst.id === "sav-target",
    )?.balance;
    const expectedOctDepEom = expectedInterest(100_000, 0.12, 31);
    expect(savOct31Balance).toBe(
      roundToCurrencyMinorUnits(
        50_000 + septemberInterest + expectedOctDepEom,
        "RUB",
      ),
    );

    // dep-cap carries September capitalized balance into October without leaking September accrual into totalAccrued
    const depCapFinal = result.instruments.find((i) => i.id === "dep-cap");
    const rolledCapPrincipal = roundToCurrencyMinorUnits(
      100_000 + septemberInterest,
      "RUB",
    );
    const expectedCapWindowAccrual =
      (rolledCapPrincipal * 0.12 * 31) / 365 +
      (roundToCurrencyMinorUnits(
        rolledCapPrincipal + (rolledCapPrincipal * 0.12 * 31) / 365,
        "RUB",
      ) *
        0.12 *
        30) /
        365;
    expect(depCapFinal?.totalAccrued).toBeCloseTo(expectedCapWindowAccrual, 6);
  });

  it("falls back to withdraw with structured warnings on same-day-maturity, dormant, and cyclic targets", () => {
    const depMaturingSameDay = createTermDeposit({
      id: "dep-maturing-target",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.1,
      startDate: "2026-06-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-12-31",
      payoutSchedule: { kind: "at_maturity" },
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
      interestRouting: { kind: "withdraw" },
    });
    const depToMaturing = createTermDeposit({
      id: "dep-to-maturing",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-06-30",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-03-31",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: {
        kind: "transfer",
        targetInstrumentId: "dep-maturing-target",
      },
    });

    const depFutureTarget = createTermDeposit({
      id: "dep-future-target",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.1,
      startDate: "2026-11-15",
      balanceAnchorDate: "2026-11-15",
      maturityDate: "2027-06-01",
      payoutSchedule: { kind: "at_maturity" },
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
      interestRouting: { kind: "withdraw" },
    });
    const depToFuture = createTermDeposit({
      id: "dep-to-future",
      currency: "RUB",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-03-31",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: {
        kind: "transfer",
        targetInstrumentId: "dep-future-target",
      },
    });

    const cycA = createSavingsAccount({
      id: "cyc-a",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.1,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      payoutSchedule: { kind: "last_day_of_month" },
      capabilities: { replenishable: true, partialWithdrawalAllowed: true },
      interestRouting: { kind: "transfer", targetInstrumentId: "cyc-b" },
    });
    const cycB = createSavingsAccount({
      id: "cyc-b",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.1,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      payoutSchedule: { kind: "last_day_of_month" },
      capabilities: { replenishable: true, partialWithdrawalAllowed: true },
      interestRouting: { kind: "transfer", targetInstrumentId: "cyc-a" },
    });
    const cycSelf = createSavingsAccount({
      id: "cyc-self",
      currency: "RUB",
      balance: 50_000,
      annualRate: 0.1,
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-10-01",
      payoutSchedule: { kind: "last_day_of_month" },
      capabilities: { replenishable: true, partialWithdrawalAllowed: true },
      interestRouting: { kind: "transfer", targetInstrumentId: "cyc-self" },
    });

    const instruments = [
      depMaturingSameDay,
      depToMaturing,
      depFutureTarget,
      depToFuture,
      cycA,
      cycB,
      cycSelf,
    ];

    const validation = validateInterestRouting(instruments);
    expect(validation.valid).toBe(false);
    expect(validation.errors.some((e) => e.code === "routing_cycle")).toBe(
      true,
    );
    expect(validation.errors.some((e) => e.code === "self_cycle")).toBe(true);

    const result = runAccrualEngine({
      instruments,
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 3,
    });

    // dep-to-maturing transfers in October and November, then falls back on 2026-12-31
    expect(
      findPayout(result, "dep-to-maturing", "2026-10-31")?.routingOutcome,
    ).toBe("transfer");
    expect(
      findPayout(result, "dep-to-maturing", "2026-11-30")?.routingOutcome,
    ).toBe("transfer");
    const dec31Fallback = findPayout(result, "dep-to-maturing", "2026-12-31");
    expect(dec31Fallback?.routingOutcome).toBe("withdraw_fallback");
    expect(
      result.warnings.some(
        (w) =>
          w.date === "2026-12-31" &&
          w.sourceInstrumentId === "dep-to-maturing" &&
          w.reason === "target_matured",
      ),
    ).toBe(true);

    // dormant target on 2026-10-31 falls back, then succeeds on 2026-11-30
    const oct31Dormant = findPayout(result, "dep-to-future", "2026-10-31");
    const nov30Active = findPayout(result, "dep-to-future", "2026-11-30");
    expect(oct31Dormant?.routingOutcome).toBe("withdraw_fallback");
    expect(nov30Active?.routingOutcome).toBe("transfer");
    expect(
      result.warnings.some(
        (w) =>
          w.date === "2026-10-31" &&
          w.sourceInstrumentId === "dep-to-future" &&
          w.reason === "target_dormant",
      ),
    ).toBe(true);

    // fallback targets receive no credit on fallback dates
    const oct31Snap = result.monthlySnapshots.find(
      (s) => s.date === "2026-10-31",
    );
    const nov30Snap = result.monthlySnapshots.find(
      (s) => s.date === "2026-11-30",
    );
    expect(
      oct31Snap?.instruments.find((i) => i.id === "dep-future-target")?.balance,
    ).toBe(50_000);
    expect(
      nov30Snap?.instruments.find((i) => i.id === "dep-future-target")?.balance,
    ).toBe(
      roundToCurrencyMinorUnits(
        50_000 + expectedInterest(100_000, 0.12, 30),
        "RUB",
      ),
    );

    const finalById = new Map(
      result.instruments.map((inst) => [inst.id, inst]),
    );
    expect(finalById.get("dep-maturing-target")?.balance).toBe(
      roundToCurrencyMinorUnits(
        100_000 +
          expectedInterest(100_000, 0.12, 31) +
          expectedInterest(100_000, 0.12, 30),
        "RUB",
      ),
    );

    // cyclic targets fall back to withdraw_fallback and preserve principal balances
    expect(finalById.get("cyc-a")?.balance).toBe(50_000);
    expect(finalById.get("cyc-b")?.balance).toBe(50_000);
    expect(finalById.get("cyc-self")?.balance).toBe(50_000);
    expect(
      result.warnings.some(
        (w) => w.sourceInstrumentId === "cyc-a" && w.reason === "routing_cycle",
      ),
    ).toBe(true);
    expect(
      result.warnings.some(
        (w) => w.sourceInstrumentId === "cyc-b" && w.reason === "routing_cycle",
      ),
    ).toBe(true);
    expect(
      result.warnings.some(
        (w) => w.sourceInstrumentId === "cyc-self" && w.reason === "self_cycle",
      ),
    ).toBe(true);
  });
});

describe("projection-engine pure import-boundary checks", () => {
  const forbiddenImportPattern =
    /(?:from\s+|import\s*\(\s*|import\s+|require\s*\(\s*)["'](?:react(?![a-zA-Z0-9_-])|react\/[^"']*|react-dom(?:\/[^"']*)?|react-native(?:[-/][^"']*)?|@expo\/[^"']*|expo(?:[-/][^"']*)?|zustand(?:\/[^"']*)?|zod(?:\/[^"']*)?|dayjs(?:\/[^"']*)?|@\/store(?:\/[^"']*)?|[^"']*storage[^"']*)["']/;
  const hostClockPattern =
    /(?:\bnew\s+Date\s*\(|(?<![.\w])Date\s*\(|\bDate\.now\s*\(|\bIntl\.DateTimeFormat\b|\bgetTimezoneOffset\b|\btoLocale(?:Date|Time)?String\b)/;

  it("contains zero React, Expo, Zustand, storage, Zod, dayjs, or host-clock dependencies", () => {
    const files = collectEngineSourceFiles(PROJECTION_ENGINE_DIR);
    expect(files.length).toBeGreaterThanOrEqual(10);

    const offenders: string[] = [];

    for (const filePath of files) {
      const source = readFileSync(filePath, "utf8");
      const relativePath = path.relative(PROJECTION_ENGINE_DIR, filePath);

      if (forbiddenImportPattern.test(source)) {
        offenders.push(`${relativePath}: forbidden import`);
      }

      if (!filePath.endsWith(".test.ts") && hostClockPattern.test(source)) {
        offenders.push(`${relativePath}: host clock or timezone reference`);
      }
    }

    expect(offenders).toEqual([]);
  });
});
