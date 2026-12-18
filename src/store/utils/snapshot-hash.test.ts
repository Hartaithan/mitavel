import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { computeSimulationHash } from "@/store/utils/snapshot-hash";
import {
  CANONICAL_ANCHOR_DATE,
  CANONICAL_HORIZON_MONTHS,
  createCanonicalPortfolioInstruments,
} from "../../../tests/fixtures/canonical-portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../tests/fixtures/instruments";

const createTestRules = (): readonly CashFlowRule[] => [
  {
    id: "rule-1",
    name: "Monthly top-up",
    direction: "contribution",
    targetInstrumentId: "bank-e-savings",
    amount: 25_000,
    schedule: {
      kind: "recurring",
      cadence: "monthly",
      startDate: "2026-10-01",
      endDate: "2027-10-01",
      dayOfMonth: 5,
    },
  },
];

const createBaseSnapshot = (): PortfolioSnapshot => ({
  instruments: createCanonicalPortfolioInstruments(),
  cashFlowRules: createTestRules(),
  calculationAnchorDate: CANONICAL_ANCHOR_DATE,
  horizonMonths: CANONICAL_HORIZON_MONTHS,
});

describe("computeSimulationHash", () => {
  it("produces deterministic hex hashes for identical and cloned snapshots", () => {
    const snapshot = createBaseSnapshot();
    const cloned: PortfolioSnapshot = JSON.parse(JSON.stringify(snapshot));

    const firstHash = computeSimulationHash(snapshot);
    const secondHash = computeSimulationHash(snapshot);
    const clonedHash = computeSimulationHash(cloned);

    expect(firstHash).toMatch(/^[0-9a-f]{16}$/);
    expect(firstHash).toBe(secondHash);
    expect(firstHash).toBe(clonedHash);
  });

  it("excludes horizonMonths from the hash", () => {
    const base = createBaseSnapshot();
    const shorter: PortfolioSnapshot = { ...base, horizonMonths: 6 };
    const longer: PortfolioSnapshot = { ...base, horizonMonths: 120 };

    expect(computeSimulationHash(shorter)).toBe(computeSimulationHash(base));
    expect(computeSimulationHash(longer)).toBe(computeSimulationHash(base));
  });

  it("changes hash when calculationAnchorDate, instruments, or cashFlowRules change", () => {
    const base = createBaseSnapshot();
    const baseHash = computeSimulationHash(base);

    const anchorChanged = computeSimulationHash({
      ...base,
      calculationAnchorDate: "2026-10-02",
    });
    const instrumentChanged = computeSimulationHash({
      ...base,
      instruments: [
        { ...base.instruments[0], balance: base.instruments[0].balance + 1 },
        ...base.instruments.slice(1),
      ],
    });
    const ruleChanged = computeSimulationHash({
      ...base,
      cashFlowRules: [
        { ...base.cashFlowRules[0], amount: base.cashFlowRules[0].amount + 1 },
      ],
    });

    expect(anchorChanged).not.toBe(baseHash);
    expect(instrumentChanged).not.toBe(baseHash);
    expect(ruleChanged).not.toBe(baseHash);
  });

  it("preserves array order sensitivity", () => {
    const base: PortfolioSnapshot = {
      instruments: [
        createSavingsAccount({ id: "sav-1" }),
        createTermDeposit({ id: "dep-1" }),
      ],
      cashFlowRules: [
        {
          id: "rule-1",
          direction: "contribution",
          targetInstrumentId: "sav-1",
          amount: 1_000,
          schedule: { kind: "one_off", date: "2026-10-10" },
        },
        {
          id: "rule-2",
          direction: "withdrawal",
          targetInstrumentId: "sav-1",
          amount: 500,
          schedule: { kind: "one_off", date: "2026-10-20" },
        },
      ],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 18,
    };

    const swappedInstruments: PortfolioSnapshot = {
      ...base,
      instruments: [base.instruments[1], base.instruments[0]],
    };
    const swappedRules: PortfolioSnapshot = {
      ...base,
      cashFlowRules: [base.cashFlowRules[1], base.cashFlowRules[0]],
    };

    expect(computeSimulationHash(swappedInstruments)).not.toBe(
      computeSimulationHash(base),
    );
    expect(computeSimulationHash(swappedRules)).not.toBe(
      computeSimulationHash(base),
    );
  });

  it("is invariant to object key insertion order, explicit undefined, and -0", () => {
    const omitted: PortfolioSnapshot = {
      instruments: [createTermDeposit({ id: "dep-1" })],
      cashFlowRules: [
        {
          id: "rule-1",
          direction: "contribution",
          targetInstrumentId: "dep-1",
          amount: 0,
          schedule: { kind: "one_off", date: "2026-10-15" },
        },
      ],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 18,
    };

    const reorderedAndUndefined = {
      horizonMonths: 60,
      calculationAnchorDate: "2026-10-01",
      cashFlowRules: [
        {
          schedule: { date: "2026-10-15", kind: "one_off" as const },
          amount: -0,
          targetInstrumentId: "dep-1",
          direction: "contribution" as const,
          name: undefined,
          id: "rule-1",
        },
      ],
      instruments: [
        createTermDeposit({
          id: "dep-1",
          name: undefined,
          maturityAction: undefined,
        }),
      ],
    } as unknown as PortfolioSnapshot;

    expect(computeSimulationHash(reorderedAndUndefined)).toBe(
      computeSimulationHash(omitted),
    );
  });
});
