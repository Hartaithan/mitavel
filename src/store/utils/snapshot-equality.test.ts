import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import {
  arePortfolioSnapshotsEqual,
  computeDraftDirtyState,
  computeDraftStatusById,
} from "@/store/utils/snapshot-equality";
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
  {
    id: "rule-2",
    direction: "withdrawal",
    targetInstrumentId: "bank-e-savings",
    amount: 10_000,
    schedule: { kind: "one_off", date: "2027-01-15" },
  },
];

const createBaseSnapshot = (): PortfolioSnapshot => ({
  instruments: createCanonicalPortfolioInstruments(),
  cashFlowRules: createTestRules(),
  calculationAnchorDate: CANONICAL_ANCHOR_DATE,
  horizonMonths: CANONICAL_HORIZON_MONTHS,
});

describe("arePortfolioSnapshotsEqual", () => {
  it("returns true for identical references and cloned identical snapshots", () => {
    const snapshot = createBaseSnapshot();
    const cloned: PortfolioSnapshot = JSON.parse(JSON.stringify(snapshot));

    expect(arePortfolioSnapshotsEqual(snapshot, snapshot)).toBe(true);
    expect(arePortfolioSnapshotsEqual(snapshot, cloned)).toBe(true);
  });

  it("treats omitted optional fields and explicit undefined as equal", () => {
    const withOmitted: PortfolioSnapshot = {
      instruments: [
        createTermDeposit({ id: "dep-1" }),
        createSavingsAccount({ id: "sav-1" }),
      ],
      cashFlowRules: [
        {
          id: "rule-1",
          direction: "contribution",
          targetInstrumentId: "sav-1",
          amount: 1_000,
          schedule: {
            kind: "recurring",
            cadence: "monthly",
            startDate: "2026-01-01",
          },
        },
      ],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 18,
    };

    const withExplicitUndefined: PortfolioSnapshot = {
      instruments: [
        createTermDeposit({
          id: "dep-1",
          name: undefined,
          maturityAction: undefined,
        }),
        createSavingsAccount({ id: "sav-1", name: undefined }),
      ],
      cashFlowRules: [
        {
          id: "rule-1",
          name: undefined,
          direction: "contribution",
          targetInstrumentId: "sav-1",
          amount: 1_000,
          schedule: {
            kind: "recurring",
            cadence: "monthly",
            startDate: "2026-01-01",
            endDate: undefined,
            dayOfMonth: undefined,
          },
        },
      ],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 18,
    };

    const roundTripped: PortfolioSnapshot = JSON.parse(
      JSON.stringify(withExplicitUndefined),
    );

    expect(arePortfolioSnapshotsEqual(withOmitted, withExplicitUndefined)).toBe(
      true,
    );
    expect(arePortfolioSnapshotsEqual(withExplicitUndefined, withOmitted)).toBe(
      true,
    );
    expect(
      arePortfolioSnapshotsEqual(withExplicitUndefined, roundTripped),
    ).toBe(true);
  });

  it("treats null as distinct from omitted or undefined properties", () => {
    const omitted: PortfolioSnapshot = {
      instruments: [createSavingsAccount({ id: "sav-1" })],
      cashFlowRules: [],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 12,
    };
    const explicitUndefined: PortfolioSnapshot = {
      instruments: [createSavingsAccount({ id: "sav-1", name: undefined })],
      cashFlowRules: [],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 12,
    };
    const withNull = {
      instruments: [{ ...createSavingsAccount({ id: "sav-1" }), name: null }],
      cashFlowRules: [],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 12,
    } as unknown as PortfolioSnapshot;

    expect(arePortfolioSnapshotsEqual(omitted, withNull)).toBe(false);
    expect(arePortfolioSnapshotsEqual(withNull, omitted)).toBe(false);
    expect(arePortfolioSnapshotsEqual(explicitUndefined, withNull)).toBe(false);
  });

  it("treats -0 and 0 as equal across JSON round-trips", () => {
    const negativeZero: PortfolioSnapshot = {
      instruments: [createSavingsAccount({ id: "sav-1", balance: -0 })],
      cashFlowRules: [],
      calculationAnchorDate: "2026-01-01",
      horizonMonths: 12,
    };
    const roundTripped: PortfolioSnapshot = JSON.parse(
      JSON.stringify(negativeZero),
    );

    expect(arePortfolioSnapshotsEqual(negativeZero, roundTripped)).toBe(true);
  });

  it("treats array order in instruments and cashFlowRules as significant", () => {
    const base = createBaseSnapshot();
    const swappedInstruments: PortfolioSnapshot = {
      ...base,
      instruments: [
        base.instruments[1],
        base.instruments[0],
        ...base.instruments.slice(2),
      ],
    };
    const swappedRules: PortfolioSnapshot = {
      ...base,
      cashFlowRules: [base.cashFlowRules[1], base.cashFlowRules[0]],
    };

    expect(arePortfolioSnapshotsEqual(base, swappedInstruments)).toBe(false);
    expect(arePortfolioSnapshotsEqual(base, swappedRules)).toBe(false);
  });

  it("detects differences in top-level, instrument, cash-flow rule, and array length fields", () => {
    const base = createBaseSnapshot();

    expect(
      arePortfolioSnapshotsEqual(base, {
        ...base,
        calculationAnchorDate: "2026-10-02",
      }),
    ).toBe(false);

    expect(
      arePortfolioSnapshotsEqual(base, {
        ...base,
        horizonMonths: 24,
      }),
    ).toBe(false);

    expect(
      arePortfolioSnapshotsEqual(base, {
        ...base,
        instruments: [
          { ...base.instruments[0], balance: base.instruments[0].balance + 1 },
          ...base.instruments.slice(1),
        ],
      }),
    ).toBe(false);

    expect(
      arePortfolioSnapshotsEqual(base, {
        ...base,
        cashFlowRules: [
          {
            ...base.cashFlowRules[0],
            amount: base.cashFlowRules[0].amount + 1,
          },
          ...base.cashFlowRules.slice(1),
        ],
      }),
    ).toBe(false);

    expect(
      arePortfolioSnapshotsEqual(base, {
        ...base,
        instruments: base.instruments.slice(0, -1),
      }),
    ).toBe(false);

    expect(
      arePortfolioSnapshotsEqual(base, {
        ...base,
        cashFlowRules: base.cashFlowRules.slice(0, 1),
      }),
    ).toBe(false);
  });
});

describe("computeDraftStatusById and computeDraftDirtyState", () => {
  it("classifies unchanged, edited, and new instruments and ignores undefined differences", () => {
    const baseline: PortfolioSnapshot = {
      instruments: [
        createTermDeposit({ id: "dep-unchanged" }),
        createSavingsAccount({ id: "sav-edited", balance: 50_000 }),
      ],
      cashFlowRules: [],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 18,
    };

    const workingDraft: PortfolioSnapshot = {
      ...baseline,
      instruments: [
        createTermDeposit({
          id: "dep-unchanged",
          name: undefined,
          maturityAction: undefined,
        }),
        createSavingsAccount({ id: "sav-edited", balance: 75_000 }),
        createSavingsAccount({ id: "sav-new" }),
      ],
    };

    expect(computeDraftStatusById(workingDraft, baseline)).toEqual({
      "dep-unchanged": "unchanged",
      "sav-edited": "edited",
      "sav-new": "new",
    });

    expect(computeDraftDirtyState(workingDraft, baseline)).toEqual({
      isDirty: true,
      draftStatusById: {
        "dep-unchanged": "unchanged",
        "sav-edited": "edited",
        "sav-new": "new",
      },
      cashFlowDraftStatusById: {},
    });
  });

  it("classifies new, edited, unchanged, and reverted-to-baseline cash-flow rules", () => {
    const baseline = createBaseSnapshot();
    const newRule: CashFlowRule = {
      id: "rule-new",
      direction: "contribution",
      targetInstrumentId: "bank-e-savings",
      amount: 5_000,
      schedule: { kind: "one_off", date: "2027-02-01" },
    };
    const editedWorkingDraft: PortfolioSnapshot = {
      ...baseline,
      cashFlowRules: [
        { ...baseline.cashFlowRules[0], amount: 30_000 },
        { ...baseline.cashFlowRules[1], name: undefined },
        newRule,
      ],
    };

    const editedResult = computeDraftDirtyState(editedWorkingDraft, baseline);
    expect(editedResult.isDirty).toBe(true);
    expect(editedResult.cashFlowDraftStatusById).toEqual({
      "rule-1": "edited",
      "rule-2": "unchanged",
      "rule-new": "new",
    });

    const revertedToBaselineDraft: PortfolioSnapshot = {
      ...baseline,
      cashFlowRules: [
        { ...baseline.cashFlowRules[0], amount: 25_000 },
        { ...baseline.cashFlowRules[1], name: undefined },
      ],
    };

    const revertedResult = computeDraftDirtyState(
      revertedToBaselineDraft,
      baseline,
    );
    expect(revertedResult.isDirty).toBe(false);
    expect(revertedResult.cashFlowDraftStatusById).toEqual({
      "rule-1": "unchanged",
      "rule-2": "unchanged",
    });
  });

  it("marks isDirty true when an instrument is removed even if remaining instruments are unchanged", () => {
    const baseline: PortfolioSnapshot = {
      instruments: [
        createTermDeposit({ id: "dep-1" }),
        createSavingsAccount({ id: "sav-1" }),
      ],
      cashFlowRules: [],
      calculationAnchorDate: "2026-10-01",
      horizonMonths: 18,
    };

    const workingDraft: PortfolioSnapshot = {
      ...baseline,
      instruments: [baseline.instruments[0]],
    };

    expect(computeDraftDirtyState(workingDraft, baseline)).toEqual({
      isDirty: true,
      draftStatusById: {
        "dep-1": "unchanged",
      },
      cashFlowDraftStatusById: {},
    });
  });

  it("marks isDirty true when horizonMonths, calculationAnchorDate, or cashFlowRules change while instruments are unchanged", () => {
    const baseline = createBaseSnapshot();
    const expectedStatuses: Record<string, "unchanged"> = {};
    for (const instrument of baseline.instruments) {
      expectedStatuses[instrument.id] = "unchanged";
    }
    const expectedRuleStatuses: Record<string, "unchanged"> = {
      "rule-1": "unchanged",
      "rule-2": "unchanged",
    };

    expect(
      computeDraftDirtyState({ ...baseline, horizonMonths: 24 }, baseline),
    ).toEqual({
      isDirty: true,
      draftStatusById: expectedStatuses,
      cashFlowDraftStatusById: expectedRuleStatuses,
    });

    expect(
      computeDraftDirtyState(
        { ...baseline, calculationAnchorDate: "2026-10-02" },
        baseline,
      ),
    ).toEqual({
      isDirty: true,
      draftStatusById: expectedStatuses,
      cashFlowDraftStatusById: expectedRuleStatuses,
    });

    expect(
      computeDraftDirtyState(
        { ...baseline, cashFlowRules: baseline.cashFlowRules.slice(0, 1) },
        baseline,
      ),
    ).toEqual({
      isDirty: true,
      draftStatusById: expectedStatuses,
      cashFlowDraftStatusById: {
        "rule-1": "unchanged",
      },
    });
  });

  it("returns isDirty false and all unchanged for identical baseline and draft", () => {
    const baseline = createBaseSnapshot();
    const result = computeDraftDirtyState(baseline, baseline);

    expect(result.isDirty).toBe(false);
    expect(Object.values(result.draftStatusById)).toEqual(
      baseline.instruments.map(() => "unchanged"),
    );
    expect(Object.values(result.cashFlowDraftStatusById)).toEqual(
      baseline.cashFlowRules.map(() => "unchanged"),
    );
  });
});
