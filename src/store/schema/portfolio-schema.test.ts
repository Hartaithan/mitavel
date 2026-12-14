import { runPortfolioProjection } from "@/features/projection-engine/engine/portfolio-projection";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  PersistedPortfolioEnvelope,
  PortfolioSnapshot,
} from "@/store/models/portfolio";
import { calendarDateSchema } from "@/store/schema/calendar-date";
import {
  PORTFOLIO_SCHEMA_VERSION,
  persistedPortfolioEnvelopeSchema,
  portfolioSnapshotSchema,
} from "@/store/schema/portfolio-schema";
import {
  CANONICAL_ANCHOR_DATE,
  CANONICAL_DISPLAY_CURRENCY,
  CANONICAL_FX_RATES,
  CANONICAL_HORIZON_MONTHS,
  createCanonicalPortfolioInstruments,
} from "../../../tests/fixtures/canonical-portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../tests/fixtures/instruments";

const createCanonicalSnapshot = (): PortfolioSnapshot => ({
  instruments: createCanonicalPortfolioInstruments(),
  cashFlowRules: [],
  calculationAnchorDate: CANONICAL_ANCHOR_DATE,
  horizonMonths: CANONICAL_HORIZON_MONTHS,
});

describe("calendarDateSchema", () => {
  it("accepts valid calendar dates including leap days", () => {
    expect(calendarDateSchema.safeParse("2026-01-01").success).toBe(true);
    expect(calendarDateSchema.safeParse("2024-02-29").success).toBe(true);
  });

  it("rejects impossible calendar dates and non-string values without throwing", () => {
    const invalidValues = [
      "2026-02-29",
      "2026-13-01",
      "2026-04-31",
      "2026-1-1",
      "",
      null,
      undefined,
      123,
      {},
      [],
    ];

    for (const value of invalidValues) {
      const result = calendarDateSchema.safeParse(value);
      expect(result.success).toBe(false);
    }
  });
});

describe("portfolioSnapshotSchema", () => {
  it("validates the canonical multi-currency portfolio snapshot and runs through projection engine", () => {
    const snapshot = createCanonicalSnapshot();
    const parsed = portfolioSnapshotSchema.safeParse(snapshot);

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = runPortfolioProjection({
      ...parsed.data,
      displayCurrency: CANONICAL_DISPLAY_CURRENCY,
      fxRates: CANONICAL_FX_RATES,
    });

    expect(result.instruments).toHaveLength(snapshot.instruments.length);
    expect(result.horizonMonths).toBe(CANONICAL_HORIZON_MONTHS);
  });

  it("validates recurring and one-off cash-flow rules across all supported cadences", () => {
    const rules: readonly CashFlowRule[] = [
      {
        id: "cf-one-off",
        name: "Bonus deposit",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 25_000,
        schedule: { kind: "one_off", date: "2026-03-15" },
      },
      {
        id: "cf-weekly",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 1_000,
        schedule: {
          kind: "recurring",
          cadence: "weekly",
          startDate: "2026-02-01",
        },
      },
      {
        id: "cf-biweekly",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 2_000,
        schedule: {
          kind: "recurring",
          cadence: "biweekly",
          startDate: "2026-02-01",
          endDate: "2026-12-31",
        },
      },
      {
        id: "cf-monthly",
        direction: "withdrawal",
        targetInstrumentId: "sav-1",
        amount: 500,
        schedule: {
          kind: "recurring",
          cadence: "monthly",
          startDate: "2026-02-01",
          dayOfMonth: 15,
        },
      },
      {
        id: "cf-quarterly",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 5_000,
        schedule: {
          kind: "recurring",
          cadence: "quarterly",
          startDate: "2026-03-01",
        },
      },
      {
        id: "cf-annual",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 10_000,
        schedule: {
          kind: "recurring",
          cadence: "annual",
          startDate: "2026-06-01",
        },
      },
    ];

    const snapshot: PortfolioSnapshot = {
      instruments: [createSavingsAccount({ id: "sav-1" })],
      cashFlowRules: rules,
      calculationAnchorDate: "2026-02-01",
      horizonMonths: 12,
    };

    const parsed = portfolioSnapshotSchema.safeParse(snapshot);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const projection = runPortfolioProjection({
      ...parsed.data,
      displayCurrency: CANONICAL_DISPLAY_CURRENCY,
      fxRates: CANONICAL_FX_RATES,
    });
    expect(projection.events.cashFlows.length).toBeGreaterThan(0);
  });

  it("rejects impossible dates, out-of-range horizonMonths, and negative balance or rate", () => {
    const base: PortfolioSnapshot = {
      instruments: [createTermDeposit({ id: "dep-1" })],
      cashFlowRules: [],
      calculationAnchorDate: "2026-02-01",
      horizonMonths: 12,
    };

    expect(
      portfolioSnapshotSchema.safeParse({
        ...base,
        calculationAnchorDate: "2026-02-29",
      }).success,
    ).toBe(false);

    for (const invalidHorizon of [0, 121, -5, 1.5]) {
      expect(
        portfolioSnapshotSchema.safeParse({
          ...base,
          horizonMonths: invalidHorizon,
        }).success,
      ).toBe(false);
    }

    expect(
      portfolioSnapshotSchema.safeParse({
        ...base,
        instruments: [createTermDeposit({ id: "dep-1", balance: -1 })],
      }).success,
    ).toBe(false);

    expect(
      portfolioSnapshotSchema.safeParse({
        ...base,
        instruments: [createTermDeposit({ id: "dep-1", annualRate: -0.01 })],
      }).success,
    ).toBe(false);
  });

  it("rejects anchor-date invariants, maturityDate <= startDate, and invalid min_monthly_balance schedules", () => {
    const baseSnapshot: PortfolioSnapshot = {
      instruments: [],
      cashFlowRules: [],
      calculationAnchorDate: "2026-06-01",
      horizonMonths: 12,
    };

    const anchorAfterCalc = portfolioSnapshotSchema.safeParse({
      ...baseSnapshot,
      instruments: [
        createTermDeposit({
          id: "dep-after",
          startDate: "2026-01-01",
          balanceAnchorDate: "2026-06-02",
        }),
      ],
    });
    expect(anchorAfterCalc.success).toBe(false);

    const futureStartMismatch = portfolioSnapshotSchema.safeParse({
      ...baseSnapshot,
      instruments: [
        createTermDeposit({
          id: "dep-future",
          startDate: "2026-07-01",
          balanceAnchorDate: "2026-06-01",
          maturityDate: "2027-07-01",
        }),
      ],
    });
    expect(futureStartMismatch.success).toBe(false);

    const gapOver120Months = portfolioSnapshotSchema.safeParse({
      ...baseSnapshot,
      instruments: [
        createTermDeposit({
          id: "dep-old",
          startDate: "2010-01-01",
          balanceAnchorDate: "2016-05-31",
          maturityDate: "2027-01-01",
        }),
      ],
    });
    expect(gapOver120Months.success).toBe(false);

    const maturityBeforeOrEqualStart = portfolioSnapshotSchema.safeParse({
      ...baseSnapshot,
      instruments: [
        createTermDeposit({
          id: "dep-mat",
          startDate: "2026-05-01",
          balanceAnchorDate: "2026-05-01",
          maturityDate: "2026-05-01",
        }),
      ],
    });
    expect(maturityBeforeOrEqualStart.success).toBe(false);

    const invalidMinMonthlyPayout = portfolioSnapshotSchema.safeParse({
      ...baseSnapshot,
      instruments: [
        createSavingsAccount({
          id: "sav-min",
          accrualBasis: "min_monthly_balance",
          payoutSchedule: { kind: "last_day_of_month" },
        }),
      ],
    });
    expect(invalidMinMonthlyPayout.success).toBe(false);
  });

  it("rejects duplicate instrument IDs, duplicate rule IDs, and invalid cash-flow schedules", () => {
    const duplicateInstruments = portfolioSnapshotSchema.safeParse({
      instruments: [
        createTermDeposit({ id: "dup-id" }),
        createSavingsAccount({ id: "dup-id" }),
      ],
      cashFlowRules: [],
      calculationAnchorDate: "2026-02-01",
      horizonMonths: 12,
    });
    expect(duplicateInstruments.success).toBe(false);

    const duplicateRules = portfolioSnapshotSchema.safeParse({
      instruments: [createSavingsAccount({ id: "sav-1" })],
      cashFlowRules: [
        {
          id: "dup-rule",
          direction: "contribution",
          targetInstrumentId: "sav-1",
          amount: 100,
          schedule: { kind: "one_off", date: "2026-03-01" },
        },
        {
          id: "dup-rule",
          direction: "withdrawal",
          targetInstrumentId: "sav-1",
          amount: 50,
          schedule: { kind: "one_off", date: "2026-04-01" },
        },
      ],
      calculationAnchorDate: "2026-02-01",
      horizonMonths: 12,
    });
    expect(duplicateRules.success).toBe(false);

    const invalidRuleSchedule = portfolioSnapshotSchema.safeParse({
      instruments: [createSavingsAccount({ id: "sav-1" })],
      cashFlowRules: [
        {
          id: "bad-weekly",
          direction: "contribution",
          targetInstrumentId: "sav-1",
          amount: 100,
          schedule: {
            kind: "recurring",
            cadence: "weekly",
            startDate: "2026-03-01",
            dayOfMonth: 10,
          },
        },
      ],
      calculationAnchorDate: "2026-02-01",
      horizonMonths: 12,
    });
    expect(invalidRuleSchedule.success).toBe(false);
  });

  it("allows missing, cyclic, and non-replenishable routing or maturity references handled by engine fallbacks", () => {
    const snapshot: PortfolioSnapshot = {
      instruments: [
        createTermDeposit({
          id: "dep-missing-ref",
          interestRouting: {
            kind: "transfer",
            targetInstrumentId: "does-not-exist",
          },
          maturityAction: {
            kind: "transfer",
            targetInstrumentId: "non-replenishable-target",
          },
        }),
        createSavingsAccount({
          id: "cycle-a",
          interestRouting: { kind: "transfer", targetInstrumentId: "cycle-b" },
        }),
        createSavingsAccount({
          id: "cycle-b",
          interestRouting: { kind: "transfer", targetInstrumentId: "cycle-a" },
        }),
        createTermDeposit({
          id: "non-replenishable-target",
          capabilities: {
            replenishable: false,
            partialWithdrawalAllowed: false,
          },
          interestRouting: { kind: "capitalize" },
        }),
      ],
      cashFlowRules: [
        {
          id: "rule-missing-target",
          direction: "contribution",
          targetInstrumentId: "unknown-instrument",
          amount: 500,
          schedule: { kind: "one_off", date: "2026-04-01" },
        },
      ],
      calculationAnchorDate: "2026-02-01",
      horizonMonths: 12,
    };

    const parsed = portfolioSnapshotSchema.safeParse(snapshot);
    expect(parsed.success).toBe(true);
  });
});

describe("persistedPortfolioEnvelopeSchema", () => {
  it("validates a version 1 envelope and rejects wrong schemaVersion", () => {
    const snapshot = createCanonicalSnapshot();
    const envelope: PersistedPortfolioEnvelope = {
      schemaVersion: PORTFOLIO_SCHEMA_VERSION,
      savedBaseline: snapshot,
      workingDraft: snapshot,
    };

    expect(persistedPortfolioEnvelopeSchema.safeParse(envelope).success).toBe(
      true,
    );
    expect(
      persistedPortfolioEnvelopeSchema.safeParse({
        ...envelope,
        schemaVersion: 2,
      }).success,
    ).toBe(false);
  });
});
