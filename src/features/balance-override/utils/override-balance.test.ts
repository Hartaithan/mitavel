import {
  computeOverrideDelta,
  computeSimulatedBalanceOnDate,
  getOverrideAnchorDateBounds,
  resolveOverrideDeltaPreview,
  validateBalanceOverride,
} from "@/features/balance-override/utils/override-balance";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

const createSnapshot = (
  overrides: Partial<PortfolioSnapshot> = {},
): PortfolioSnapshot => ({
  instruments: [],
  cashFlowRules: [],
  calculationAnchorDate: "2026-11-15",
  horizonMonths: 12,
  ...overrides,
});

describe("computeSimulatedBalanceOnDate", () => {
  it("returns exact instrument balance when targetDate equals balanceAnchorDate", () => {
    const savings = createSavingsAccount({
      id: "sav-1",
      balance: 123_456.78,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    const newerDeposit = createTermDeposit({
      id: "dep-newer",
      startDate: "2026-10-01",
      balanceAnchorDate: "2026-11-01",
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-1" },
    });
    const snapshot = createSnapshot({
      instruments: [savings, newerDeposit],
      calculationAnchorDate: "2026-11-15",
    });

    const result = computeSimulatedBalanceOnDate({
      snapshot,
      instrumentId: "sav-1",
      targetDate: "2026-10-01",
    });

    expect(result).toEqual({
      kind: "exact",
      balance: 123_456.78,
    });
  });

  it("rolls forward exact actual/365 accrual and incoming transfers from older-anchored instruments", () => {
    const savings = createSavingsAccount({
      id: "sav-1",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const feederDeposit = createTermDeposit({
      id: "dep-1",
      balance: 200_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-06-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-1" },
      maturityAction: { kind: "withdraw" },
    });
    const snapshot = createSnapshot({
      instruments: [savings, feederDeposit],
      calculationAnchorDate: "2026-11-15",
    });

    const result = computeSimulatedBalanceOnDate({
      snapshot,
      instrumentId: "sav-1",
      targetDate: "2026-11-01",
    });

    // 31 days in Oct 2026 (non-leap): savings 1019.18 + feeder 2038.36 = 103057.54
    expect(result).toEqual({
      kind: "exact",
      balance: 103_057.54,
    });
  });

  it("uses actual/366 day count during leap years", () => {
    const savings = createSavingsAccount({
      id: "sav-leap",
      balance: 366_000,
      annualRate: 0.1,
      startDate: "2024-01-01",
      balanceAnchorDate: "2024-02-01",
      payoutSchedule: { kind: "last_day_of_month" },
      interestRouting: { kind: "capitalize" },
    });
    const snapshot = createSnapshot({
      instruments: [savings],
      calculationAnchorDate: "2024-04-01",
    });

    const result = computeSimulatedBalanceOnDate({
      snapshot,
      instrumentId: "sav-leap",
      targetDate: "2024-03-01",
    });

    // 29 days in Feb 2024 / 366 * 0.10 * 366000 = 2900
    expect(result).toEqual({
      kind: "exact",
      balance: 368_900,
    });
  });

  it("sanitizes unrelated newer-anchored, future-starting, and referenced instruments and cash-flow rules", () => {
    const targetSavings = createSavingsAccount({
      id: "sav-target",
      balance: 100_000,
      annualRate: 0,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    const retainedDeposit = createTermDeposit({
      id: "dep-retained",
      balance: 50_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2026-10-20",
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-newer" },
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-newer" },
    });
    const newerUnrelated = createSavingsAccount({
      id: "sav-newer",
      balance: 70_000,
      startDate: "2026-05-01",
      balanceAnchorDate: "2026-11-10",
      interestRouting: { kind: "capitalize" },
    });
    const plannedInstrument = createTermDeposit({
      id: "dep-planned",
      balance: 0,
      startDate: "2026-12-01",
      balanceAnchorDate: "2026-12-01",
      maturityDate: "2027-06-01",
    });

    const snapshot = createSnapshot({
      instruments: [
        targetSavings,
        retainedDeposit,
        newerUnrelated,
        plannedInstrument,
      ],
      cashFlowRules: [
        {
          id: "cf-target",
          direction: "contribution",
          targetInstrumentId: "sav-target",
          amount: 5_000,
          schedule: { kind: "one_off", date: "2026-10-15" },
        },
        {
          id: "cf-excluded",
          direction: "contribution",
          targetInstrumentId: "sav-newer",
          amount: 10_000,
          schedule: { kind: "one_off", date: "2026-11-12" },
        },
      ],
      calculationAnchorDate: "2026-11-15",
    });

    const result = computeSimulatedBalanceOnDate({
      snapshot,
      instrumentId: "sav-target",
      targetDate: "2026-11-01",
    });

    expect(result).toEqual({
      kind: "exact",
      balance: 105_000,
    });
  });

  it("returns approximate result with excluded incoming interest source names", () => {
    const targetSavings = createSavingsAccount({
      id: "sav-target",
      balance: 50_000,
      annualRate: 0,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    const newerNamedFeeder = createTermDeposit({
      id: "dep-named",
      name: "Bank B Deposit",
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-11-10",
      maturityDate: "2027-09-01",
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-target" },
    });
    const newerUnnamedFeeder = createTermDeposit({
      id: "dep-unnamed",
      startDate: "2026-09-01",
      balanceAnchorDate: "2026-11-12",
      maturityDate: "2027-09-01",
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-target" },
    });
    const snapshot = createSnapshot({
      instruments: [targetSavings, newerNamedFeeder, newerUnnamedFeeder],
      calculationAnchorDate: "2026-11-15",
    });

    const withFallback = computeSimulatedBalanceOnDate({
      snapshot,
      instrumentId: "sav-target",
      targetDate: "2026-11-01",
      fallbackSourceName: () => "Unnamed Term Deposit",
    });

    expect(withFallback).toEqual({
      kind: "approximate",
      balance: 50_000,
      excludedSourceNames: ["Bank B Deposit", "Unnamed Term Deposit"],
    });

    const withoutFallback = computeSimulatedBalanceOnDate({
      snapshot,
      instrumentId: "sav-target",
      targetDate: "2026-11-01",
    });

    expect(withoutFallback).toEqual({
      kind: "approximate",
      balance: 50_000,
      excludedSourceNames: ["Bank B Deposit", "dep-unnamed"],
    });
  });

  it("returns approximate when a newer-anchored deposit matures on or before targetDate with transfer or rollover into target", () => {
    const targetSavings = createSavingsAccount({
      id: "sav-target",
      balance: 50_000,
      annualRate: 0,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-09-01",
    });
    const maturedNewerAnchored = createTermDeposit({
      id: "dep-mat-transfer",
      name: "Matured Feeder",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-11-10",
      maturityDate: "2026-10-15",
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-target" },
    });
    const futureMaturingNewerAnchored = createTermDeposit({
      id: "dep-future-mat",
      name: "Future Maturity Feeder",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-11-10",
      maturityDate: "2027-01-15",
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-target" },
    });

    const snapshotWithMatured = createSnapshot({
      instruments: [targetSavings, maturedNewerAnchored],
      calculationAnchorDate: "2026-11-15",
    });
    expect(
      computeSimulatedBalanceOnDate({
        snapshot: snapshotWithMatured,
        instrumentId: "sav-target",
        targetDate: "2026-11-01",
      }),
    ).toEqual({
      kind: "approximate",
      balance: 50_000,
      excludedSourceNames: ["Matured Feeder"],
    });

    const snapshotWithFutureMat = createSnapshot({
      instruments: [targetSavings, futureMaturingNewerAnchored],
      calculationAnchorDate: "2026-11-15",
    });
    expect(
      computeSimulatedBalanceOnDate({
        snapshot: snapshotWithFutureMat,
        instrumentId: "sav-target",
        targetDate: "2026-11-01",
      }),
    ).toEqual({
      kind: "exact",
      balance: 50_000,
    });
  });

  it("returns approximate when a transitive multi-hop incoming source has a newer balanceAnchorDate than targetDate", () => {
    const depositA = createTermDeposit({
      id: "dep-a",
      name: "Deposit A",
      balance: 100_000,
      annualRate: 0.12,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-11-10",
      maturityDate: "2027-06-01",
      interestRouting: { kind: "transfer", targetInstrumentId: "dep-b" },
    });
    const depositB = createTermDeposit({
      id: "dep-b",
      name: "Deposit B",
      balance: 200_000,
      annualRate: 0,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-06-01",
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-c" },
    });
    const savingsC = createSavingsAccount({
      id: "sav-c",
      name: "Savings C",
      balance: 50_000,
      annualRate: 0,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });

    const snapshot = createSnapshot({
      instruments: [depositA, depositB, savingsC],
      calculationAnchorDate: "2026-11-15",
    });

    const result = computeSimulatedBalanceOnDate({
      snapshot,
      instrumentId: "sav-c",
      targetDate: "2026-11-01",
    });

    expect(result).toEqual({
      kind: "approximate",
      balance: 50_000,
      excludedSourceNames: ["Deposit A"],
    });
  });

  it("returns unavailable_before_anchor when targetDate is before instrument.balanceAnchorDate", () => {
    const savings = createSavingsAccount({
      id: "sav-1",
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    const snapshot = createSnapshot({
      instruments: [savings],
      calculationAnchorDate: "2026-11-15",
    });

    const result = computeSimulatedBalanceOnDate({
      snapshot,
      instrumentId: "sav-1",
      targetDate: "2026-09-15",
    });

    expect(result).toEqual({ kind: "unavailable_before_anchor" });
  });

  it("throws RangeError for an unknown instrumentId", () => {
    const snapshot = createSnapshot();
    expect(() =>
      computeSimulatedBalanceOnDate({
        snapshot,
        instrumentId: "missing",
        targetDate: "2026-10-01",
      }),
    ).toThrow(RangeError);
  });
});

describe("resolveOverrideDeltaPreview", () => {
  it("returns normalized actualBalance and delta for valid inputs and null for invalid or unavailable inputs", () => {
    const exact = { kind: "exact", balance: 100.12 } as const;

    expect(resolveOverrideDeltaPreview(exact, "100,32")).toEqual({
      actualBalance: 100.32,
      delta: 0.2,
    });

    const zeroPreview = resolveOverrideDeltaPreview(
      { kind: "exact", balance: 0 },
      "-0",
    );
    expect(zeroPreview).toEqual({ actualBalance: 0, delta: 0 });
    expect(Object.is(zeroPreview?.actualBalance, -0)).toBe(false);
    expect(Object.is(zeroPreview?.delta, -0)).toBe(false);

    expect(resolveOverrideDeltaPreview(exact, "")).toBeNull();
    expect(resolveOverrideDeltaPreview(exact, "-10")).toBeNull();
    expect(resolveOverrideDeltaPreview(exact, "1e5")).toBeNull();
    expect(
      resolveOverrideDeltaPreview(
        { kind: "unavailable_before_anchor" },
        "100.32",
      ),
    ).toBeNull();
  });
});

describe("computeOverrideDelta", () => {
  it("computes positive, negative, and zero deltas and handles invalid or unavailable inputs", () => {
    const exact = { kind: "exact", balance: 100_000 } as const;

    expect(computeOverrideDelta(exact, "102 500")).toBe(2_500);
    expect(computeOverrideDelta(exact, "99500")).toBe(-500);
    expect(computeOverrideDelta(exact, "100000")).toBe(0);
    expect(computeOverrideDelta({ kind: "exact", balance: 0 }, "-0")).toBe(0);
    expect(
      Object.is(computeOverrideDelta({ kind: "exact", balance: 0 }, "-0"), -0),
    ).toBe(false);
    expect(
      computeOverrideDelta({ kind: "exact", balance: 100.12 }, "100,32"),
    ).toBe(0.2);

    expect(computeOverrideDelta(exact, "")).toBeNull();
    expect(computeOverrideDelta(exact, "-100")).toBeNull();
    expect(computeOverrideDelta(exact, "1e5")).toBeNull();
    expect(computeOverrideDelta(exact, "abc")).toBeNull();
    expect(
      computeOverrideDelta({ kind: "unavailable_before_anchor" }, "102500"),
    ).toBeNull();
  });
});

describe("getOverrideAnchorDateBounds and validateBalanceOverride", () => {
  it("computes minDate as max(startDate, calculationAnchorDate - 120 months) and maxDate as calculationAnchorDate", () => {
    const recentStart = createSavingsAccount({
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    expect(getOverrideAnchorDateBounds(recentStart, "2026-11-15")).toEqual({
      minDate: "2026-01-01",
      maxDate: "2026-11-15",
    });

    const veryOldStart = createSavingsAccount({
      startDate: "2010-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    expect(getOverrideAnchorDateBounds(veryOldStart, "2026-11-15")).toEqual({
      minDate: "2016-11-15",
      maxDate: "2026-11-15",
    });

    const planned = createTermDeposit({
      startDate: "2026-12-01",
      balanceAnchorDate: "2026-12-01",
      maturityDate: "2027-06-01",
    });
    expect(getOverrideAnchorDateBounds(planned, "2026-11-15")).toBeUndefined();
  });

  it("accepts valid pre-anchor dates within bounds and comma decimal separators", () => {
    const savings = createSavingsAccount({
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });

    const result = validateBalanceOverride({
      instrument: savings,
      calculationAnchorDate: "2026-11-15",
      actualBalanceInput: "102 500,75",
      balanceAnchorDate: "2026-06-15",
    });

    expect(result).toEqual({
      ok: true,
      balance: 102_500.75,
      balanceAnchorDate: "2026-06-15",
    });
  });

  it("rejects invalid, negative, and scientific-notation balance inputs", () => {
    const savings = createSavingsAccount({
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-10-01",
    });

    const emptyRes = validateBalanceOverride({
      instrument: savings,
      calculationAnchorDate: "2026-11-15",
      actualBalanceInput: "   ",
      balanceAnchorDate: "2026-11-15",
    });
    expect(emptyRes).toEqual({
      ok: false,
      fieldErrors: {
        actualBalance: { key: "portfolio.validation.balanceRequired" },
      },
    });

    const scientificRes = validateBalanceOverride({
      instrument: savings,
      calculationAnchorDate: "2026-11-15",
      actualBalanceInput: "1e5",
      balanceAnchorDate: "2026-11-15",
    });
    expect(scientificRes).toEqual({
      ok: false,
      fieldErrors: {
        actualBalance: { key: "portfolio.validation.balanceInvalid" },
      },
    });

    const negativeRes = validateBalanceOverride({
      instrument: savings,
      calculationAnchorDate: "2026-11-15",
      actualBalanceInput: "-50",
      balanceAnchorDate: "2026-11-15",
    });
    expect(negativeRes).toEqual({
      ok: false,
      fieldErrors: {
        actualBalance: { key: "portfolio.validation.balanceNegative" },
      },
    });
  });

  it("rejects balanceAnchorDate outside startDate, calculationAnchorDate, and 120-month bounds", () => {
    const savings = createSavingsAccount({
      startDate: "2010-01-01",
      balanceAnchorDate: "2026-10-01",
    });
    const newerSavings = createSavingsAccount({
      startDate: "2026-03-01",
      balanceAnchorDate: "2026-10-01",
    });

    expect(
      validateBalanceOverride({
        instrument: newerSavings,
        calculationAnchorDate: "2026-11-15",
        actualBalanceInput: "50000",
        balanceAnchorDate: "2026-02-28",
      }),
    ).toEqual({
      ok: false,
      fieldErrors: {
        balanceAnchorDate: { key: "portfolio.validation.anchorBeforeStart" },
      },
    });

    expect(
      validateBalanceOverride({
        instrument: newerSavings,
        calculationAnchorDate: "2026-11-15",
        actualBalanceInput: "50000",
        balanceAnchorDate: "2026-11-16",
      }),
    ).toEqual({
      ok: false,
      fieldErrors: {
        balanceAnchorDate: {
          key: "portfolio.validation.anchorAfterCalculationDate",
          params: { date: "2026-11-15" },
        },
      },
    });

    expect(
      validateBalanceOverride({
        instrument: savings,
        calculationAnchorDate: "2026-11-15",
        actualBalanceInput: "50000",
        balanceAnchorDate: "2016-11-14",
      }),
    ).toEqual({
      ok: false,
      fieldErrors: {
        balanceAnchorDate: {
          key: "portfolio.validation.anchorTooOld",
          params: { date: "2026-11-15" },
        },
      },
    });

    expect(
      validateBalanceOverride({
        instrument: savings,
        calculationAnchorDate: "2026-11-15",
        actualBalanceInput: "50000",
        balanceAnchorDate: "2026-02-30",
      }),
    ).toEqual({
      ok: false,
      fieldErrors: {
        balanceAnchorDate: { key: "portfolio.validation.dateInvalid" },
      },
    });
  });
});
