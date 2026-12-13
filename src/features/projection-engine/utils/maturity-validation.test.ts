import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { MaturityAction } from "@/features/projection-engine/models/maturity";
import {
  assertValidMaturityActions,
  collectPreAnchorMaturedDeposits,
  isPreAnchorMaturedDeposit,
  validateMaturityActions,
} from "@/features/projection-engine/utils/maturity-validation";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

const makeTermDeposit = (
  id: InstrumentId,
  overrides: Parameters<typeof createTermDeposit>[0] = {},
) => createTermDeposit({ id, ...overrides });

const makeSavings = (
  id: InstrumentId,
  overrides: Parameters<typeof createSavingsAccount>[0] = {},
) => createSavingsAccount({ id, ...overrides });

describe("assertValidMaturityActions", () => {
  it("accepts omitted, withdraw, transfer, and valid rollover actions while ignoring savings accounts", () => {
    const instruments: ProjectionInstrument[] = [
      makeSavings("sav-1"),
      makeTermDeposit("dep-omitted"),
      makeTermDeposit("dep-withdraw", {
        maturityAction: { kind: "withdraw" },
      }),
      makeTermDeposit("dep-transfer", {
        maturityAction: { kind: "transfer", targetInstrumentId: "sav-1" },
      }),
      makeTermDeposit("dep-rollover-full", {
        maturityAction: { kind: "rollover", targetInstrumentId: "dep-next" },
      }),
      makeTermDeposit("dep-rollover-custom", {
        maturityAction: {
          kind: "rollover",
          targetInstrumentId: "dep-next",
          amount: 250_000,
        },
      }),
    ];

    expect(() => assertValidMaturityActions(instruments)).not.toThrow();
  });

  it("throws RangeError on invalid action shape or kind", () => {
    expect(() =>
      assertValidMaturityActions([
        makeTermDeposit("dep-bad-obj", {
          maturityAction: null as unknown as MaturityAction,
        }),
      ]),
    ).toThrow(RangeError);

    expect(() =>
      assertValidMaturityActions([
        makeTermDeposit("dep-bad-kind", {
          maturityAction: { kind: "reinvest" } as unknown as MaturityAction,
        }),
      ]),
    ).toThrow(RangeError);
  });

  it("throws RangeError when rollover or transfer targetInstrumentId is empty or non-string", () => {
    expect(() =>
      assertValidMaturityActions([
        makeTermDeposit("dep-empty-transfer", {
          maturityAction: { kind: "transfer", targetInstrumentId: "" },
        }),
      ]),
    ).toThrow(RangeError);

    expect(() =>
      assertValidMaturityActions([
        makeTermDeposit("dep-whitespace-rollover", {
          maturityAction: { kind: "rollover", targetInstrumentId: "   " },
        }),
      ]),
    ).toThrow(RangeError);

    expect(() =>
      assertValidMaturityActions([
        makeTermDeposit("dep-nonstring-target", {
          maturityAction: {
            kind: "transfer",
            targetInstrumentId: 123 as unknown as string,
          },
        }),
      ]),
    ).toThrow(RangeError);
  });

  it("throws RangeError when rollover amount is <= 0, NaN, Infinity, or non-number", () => {
    for (const badAmount of [0, -100, Number.NaN, Infinity, -Infinity]) {
      expect(() =>
        assertValidMaturityActions([
          makeTermDeposit("dep-bad-amount", {
            maturityAction: {
              kind: "rollover",
              targetInstrumentId: "dep-2",
              amount: badAmount,
            },
          }),
        ]),
      ).toThrow(RangeError);
    }

    expect(() =>
      assertValidMaturityActions([
        makeTermDeposit("dep-str-amount", {
          maturityAction: {
            kind: "rollover",
            targetInstrumentId: "dep-2",
            amount: "1000" as unknown as number,
          },
        }),
      ]),
    ).toThrow(RangeError);
  });
});

describe("validateMaturityActions", () => {
  it("reports missing_target and self_target without continuing to further target checks", () => {
    const depMissing = makeTermDeposit("dep-1", {
      maturityAction: { kind: "transfer", targetInstrumentId: "unknown" },
    });
    const depSelf = makeTermDeposit("dep-2", {
      maturityAction: { kind: "rollover", targetInstrumentId: "dep-2" },
    });

    const result = validateMaturityActions([depMissing, depSelf]);
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([
      expect.objectContaining({
        code: "missing_target",
        sourceInstrumentId: "dep-1",
        targetInstrumentId: "unknown",
        actionKind: "transfer",
      }),
      expect.objectContaining({
        code: "self_target",
        sourceInstrumentId: "dep-2",
        targetInstrumentId: "dep-2",
        actionKind: "rollover",
      }),
    ]);
  });

  it("reports currency_mismatch, target_not_replenishable, and target_unavailable_on_maturity_date for transfers", () => {
    const usdClosed = makeTermDeposit("dep-usd-closed", {
      currency: "USD",
      startDate: "2026-06-01",
      balanceAnchorDate: "2026-06-01",
      maturityDate: "2026-12-01",
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });
    const srcMulti = makeTermDeposit("dep-src-multi", {
      currency: "RUB",
      maturityDate: "2026-05-01",
      maturityAction: {
        kind: "transfer",
        targetInstrumentId: "dep-usd-closed",
      },
    });

    const savFuture = makeSavings("sav-future", {
      startDate: "2026-05-02",
      balanceAnchorDate: "2026-05-02",
    });
    const srcToFuture = makeTermDeposit("dep-src-future", {
      maturityDate: "2026-05-01",
      maturityAction: { kind: "transfer", targetInstrumentId: "sav-future" },
    });

    const depSameDay = makeTermDeposit("dep-same-day", {
      maturityDate: "2026-05-01",
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
    });
    const srcToSameDay = makeTermDeposit("dep-src-same-day", {
      maturityDate: "2026-05-01",
      maturityAction: { kind: "transfer", targetInstrumentId: "dep-same-day" },
    });

    const result = validateMaturityActions([
      usdClosed,
      srcMulti,
      savFuture,
      srcToFuture,
      depSameDay,
      srcToSameDay,
    ]);

    expect(result.valid).toBe(false);
    expect(
      result.errors.map((err) => [err.sourceInstrumentId, err.code]),
    ).toEqual([
      ["dep-src-future", "target_unavailable_on_maturity_date"],
      ["dep-src-multi", "currency_mismatch"],
      ["dep-src-multi", "target_not_replenishable"],
      ["dep-src-multi", "target_unavailable_on_maturity_date"],
      ["dep-src-same-day", "target_unavailable_on_maturity_date"],
    ]);
  });

  it("reports rollover_start_date_mismatch and permits rollover into non-replenishable deposit or savings account", () => {
    const validDepTarget = makeTermDeposit("dep-next", {
      startDate: "2026-05-01",
      balanceAnchorDate: "2026-05-01",
      maturityDate: "2026-11-01",
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });
    const validSavTarget = makeSavings("sav-next", {
      startDate: "2026-05-01",
      balanceAnchorDate: "2026-05-01",
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });
    const mismatchedTarget = makeTermDeposit("dep-mismatch-target", {
      startDate: "2026-05-02",
      balanceAnchorDate: "2026-05-02",
      maturityDate: "2026-11-01",
    });

    const srcToDep = makeTermDeposit("dep-1", {
      maturityDate: "2026-05-01",
      maturityAction: { kind: "rollover", targetInstrumentId: "dep-next" },
    });
    const srcToSav = makeTermDeposit("dep-2", {
      maturityDate: "2026-05-01",
      maturityAction: { kind: "rollover", targetInstrumentId: "sav-next" },
    });
    const srcBadDate = makeTermDeposit("dep-3", {
      maturityDate: "2026-05-01",
      maturityAction: {
        kind: "rollover",
        targetInstrumentId: "dep-mismatch-target",
      },
    });

    const result = validateMaturityActions([
      validDepTarget,
      validSavTarget,
      mismatchedTarget,
      srcToDep,
      srcToSav,
      srcBadDate,
    ]);

    expect(result.valid).toBe(false);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]).toMatchObject({
      code: "rollover_start_date_mismatch",
      sourceInstrumentId: "dep-3",
      targetInstrumentId: "dep-mismatch-target",
      actionKind: "rollover",
    });
  });

  it("skips deposits without maturityAction, withdraw actions, and pre-anchor matured sources", () => {
    const preAnchorByRef = makeTermDeposit("dep-matured-ref", {
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-03-01",
      maturityAction: { kind: "transfer", targetInstrumentId: "missing" },
    });
    const preAnchorByBalanceAnchor = makeTermDeposit("dep-matured-anchor", {
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-04-01",
      maturityDate: "2026-03-15",
      maturityAction: { kind: "rollover", targetInstrumentId: "missing" },
    });
    const depWithdraw = makeTermDeposit("dep-withdraw", {
      maturityDate: "2026-06-01",
      maturityAction: { kind: "withdraw" },
    });
    const depOmitted = makeTermDeposit("dep-omitted", {
      maturityDate: "2026-06-01",
    });

    expect(
      validateMaturityActions(
        [preAnchorByRef, preAnchorByBalanceAnchor, depWithdraw, depOmitted],
        "2026-03-10",
      ),
    ).toEqual({ valid: true, errors: [] });

    expect(validateMaturityActions([preAnchorByBalanceAnchor])).toEqual({
      valid: true,
      errors: [],
    });
  });

  it("produces identical validation output regardless of input array permutation", () => {
    const a = makeTermDeposit("a", {
      maturityDate: "2026-05-01",
      maturityAction: { kind: "transfer", targetInstrumentId: "missing-a" },
    });
    const b = makeTermDeposit("b", {
      maturityDate: "2026-05-01",
      maturityAction: { kind: "rollover", targetInstrumentId: "b" },
    });
    const c = makeTermDeposit("c", {
      currency: "USD",
      maturityDate: "2026-05-01",
      maturityAction: { kind: "transfer", targetInstrumentId: "d" },
    });
    const d = makeSavings("d", {
      currency: "RUB",
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });

    const first = validateMaturityActions([a, b, c, d]);
    const second = validateMaturityActions([d, c, b, a]);

    expect(first).toEqual(second);
  });
});

describe("pre-anchor matured deposit handling", () => {
  it("detects pre-anchor matured deposits and collects idleByCurrency and warnings", () => {
    const maturedRub1 = makeTermDeposit("dep-b", {
      currency: "RUB",
      balance: 100_000.124,
      startDate: "2025-01-01",
      balanceAnchorDate: "2025-01-01",
      maturityDate: "2026-02-15",
    });
    const maturedRub2 = makeTermDeposit("dep-a", {
      currency: "RUB",
      balance: 50_000.556,
      startDate: "2025-01-01",
      balanceAnchorDate: "2025-01-01",
      maturityDate: "2026-03-01",
    });
    const maturedUsd = makeTermDeposit("dep-c", {
      currency: "USD",
      balance: 1_200,
      startDate: "2025-01-01",
      balanceAnchorDate: "2025-01-01",
      maturityDate: "2026-03-10",
    });
    const maturedZero = makeTermDeposit("dep-d-zero", {
      currency: "RUB",
      balance: 0,
      startDate: "2025-01-01",
      balanceAnchorDate: "2025-01-01",
      maturityDate: "2026-01-20",
    });
    const maturedSubMinorZero = makeTermDeposit("dep-e-dust", {
      currency: "RUB",
      balance: 0.001,
      startDate: "2025-01-01",
      balanceAnchorDate: "2025-01-01",
      maturityDate: "2026-01-20",
    });
    const activeDeposit = makeTermDeposit("dep-active", {
      balance: 300_000,
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-01-01",
      maturityDate: "2026-04-01",
    });
    const savings = makeSavings("sav-1", { balance: 75_000 });

    const anchorDate: CalendarDate = "2026-04-01";
    expect(isPreAnchorMaturedDeposit(maturedRub1, anchorDate)).toBe(true);
    expect(isPreAnchorMaturedDeposit(activeDeposit, anchorDate)).toBe(false);
    expect(isPreAnchorMaturedDeposit(savings, anchorDate)).toBe(false);

    const collected = collectPreAnchorMaturedDeposits(
      [
        maturedRub1,
        maturedRub2,
        maturedUsd,
        maturedZero,
        maturedSubMinorZero,
        activeDeposit,
        savings,
      ],
      anchorDate,
    );

    expect(collected.idleByCurrency).toEqual({
      RUB: 150_000.68,
      USD: 1_200,
    });
    expect(collected.warnings).toHaveLength(3);
    expect(collected.warnings).toEqual([
      expect.objectContaining({
        code: "matured_before_anchor_with_balance",
        date: "2026-04-01",
        sourceInstrumentId: "dep-a",
        balance: 50_000.56,
        currency: "RUB",
      }),
      expect.objectContaining({
        code: "matured_before_anchor_with_balance",
        date: "2026-04-01",
        sourceInstrumentId: "dep-b",
        balance: 100_000.12,
        currency: "RUB",
      }),
      expect.objectContaining({
        code: "matured_before_anchor_with_balance",
        date: "2026-04-01",
        sourceInstrumentId: "dep-c",
        balance: 1_200,
        currency: "USD",
      }),
    ]);
  });

  it("treats deposit matured before its own balanceAnchorDate as pre-anchor matured", () => {
    const dep = makeTermDeposit("dep-anchor", {
      startDate: "2026-01-01",
      balanceAnchorDate: "2026-04-05",
      maturityDate: "2026-04-02",
      balance: 25_000,
    });

    expect(isPreAnchorMaturedDeposit(dep, "2026-04-01")).toBe(true);
  });
});
