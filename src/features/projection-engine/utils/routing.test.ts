import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import {
  buildRoutingGraph,
  detectRoutingCycles,
  resolveInterestRouting,
  validateInterestRouting,
} from "@/features/projection-engine/utils/routing";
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

const toMap = (
  instruments: readonly ProjectionInstrument[],
): ReadonlyMap<InstrumentId, ProjectionInstrument> =>
  new Map(instruments.map((instrument) => [instrument.id, instrument]));

describe("validateInterestRouting and detectRoutingCycles", () => {
  it("accepts valid capitalize, withdraw, and same-currency replenishable transfer graphs", () => {
    const savings = makeSavings("sav-1", {
      interestRouting: { kind: "capitalize" },
    });
    const deposit = makeTermDeposit("dep-1", {
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-1" },
    });
    const external = makeTermDeposit("dep-2", {
      interestRouting: { kind: "withdraw" },
    });

    const result = validateInterestRouting([deposit, savings, external]);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.cyclicInstrumentIds.size).toBe(0);
  });

  it("detects self-cycles, 2-hop cycles, 3-hop cycles, and excludes non-cyclic feeders", () => {
    const selfLoop = makeSavings("self", {
      interestRouting: { kind: "transfer", targetInstrumentId: "self" },
    });
    const a = makeSavings("a", {
      interestRouting: { kind: "transfer", targetInstrumentId: "b" },
    });
    const b = makeSavings("b", {
      interestRouting: { kind: "transfer", targetInstrumentId: "a" },
    });
    const c = makeSavings("c", {
      interestRouting: { kind: "transfer", targetInstrumentId: "d" },
    });
    const d = makeSavings("d", {
      interestRouting: { kind: "transfer", targetInstrumentId: "e" },
    });
    const e = makeSavings("e", {
      interestRouting: { kind: "transfer", targetInstrumentId: "c" },
    });
    const feeder = makeTermDeposit("feeder", {
      interestRouting: { kind: "transfer", targetInstrumentId: "a" },
    });

    const instruments = [feeder, e, d, c, b, a, selfLoop];
    const cycles = detectRoutingCycles(instruments);
    expect(cycles).toEqual(new Set(["self", "a", "b", "c", "d", "e"]));
    expect(cycles.has("feeder")).toBe(false);

    const validation = validateInterestRouting(instruments);
    expect(validation.valid).toBe(false);
    expect(validation.errors.map((err) => err.code)).toEqual([
      "self_cycle",
      "routing_cycle",
      "routing_cycle",
    ]);
  });

  it("detects missing targets, non-replenishable targets, and currency mismatches", () => {
    const toMissing = makeTermDeposit("dep-missing", {
      interestRouting: { kind: "transfer", targetInstrumentId: "unknown" },
    });
    const nonReplenishable = makeTermDeposit("dep-closed", {
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });
    const toNonReplenishable = makeTermDeposit("dep-to-closed", {
      interestRouting: { kind: "transfer", targetInstrumentId: "dep-closed" },
    });
    const usdDeposit = makeTermDeposit("dep-usd", {
      currency: "USD",
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-rub" },
    });
    const rubSavings = makeSavings("sav-rub", { currency: "RUB" });

    const validation = validateInterestRouting([
      toMissing,
      nonReplenishable,
      toNonReplenishable,
      usdDeposit,
      rubSavings,
    ]);

    expect(validation.valid).toBe(false);
    expect(validation.errors).toHaveLength(3);
    expect(validation.errors.map((err) => err.code)).toEqual([
      "missing_target",
      "target_not_replenishable",
      "currency_mismatch",
    ]);
  });

  it("produces identical validation output regardless of input array permutation", () => {
    const a = makeSavings("a", {
      interestRouting: { kind: "transfer", targetInstrumentId: "b" },
    });
    const b = makeSavings("b", {
      interestRouting: { kind: "transfer", targetInstrumentId: "a" },
    });
    const c = makeTermDeposit("c", {
      currency: "USD",
      interestRouting: { kind: "transfer", targetInstrumentId: "a" },
    });

    const first = validateInterestRouting([a, b, c]);
    const second = validateInterestRouting([c, b, a]);

    expect(first.valid).toBe(second.valid);
    expect(first.errors).toEqual(second.errors);
    expect([...first.cyclicInstrumentIds]).toEqual([
      ...second.cyclicInstrumentIds,
    ]);
  });

  it("rejects duplicate instrument IDs with RangeError", () => {
    const first = makeTermDeposit("dup-1");
    const second = makeSavings("dup-1");

    expect(() => buildRoutingGraph([first, second])).toThrow(RangeError);
    expect(() => detectRoutingCycles([first, second])).toThrow(RangeError);
    expect(() => validateInterestRouting([first, second])).toThrow(RangeError);
  });
});

describe("resolveInterestRouting", () => {
  it("resolves capitalize, withdraw, and valid transfer directly", () => {
    const cap = makeSavings("cap", { interestRouting: { kind: "capitalize" } });
    const wd = makeTermDeposit("wd", { interestRouting: { kind: "withdraw" } });
    const src = makeTermDeposit("src", {
      interestRouting: { kind: "transfer", targetInstrumentId: "cap" },
    });
    const instrumentsById = toMap([cap, wd, src]);

    expect(
      resolveInterestRouting({
        source: cap,
        payoutDate: "2026-10-01",
        amount: 500,
        instrumentsById,
      }),
    ).toEqual({ outcome: "capitalize" });

    expect(
      resolveInterestRouting({
        source: wd,
        payoutDate: "2026-10-31",
        amount: 1000,
        instrumentsById,
      }),
    ).toEqual({ outcome: "withdraw" });

    expect(
      resolveInterestRouting({
        source: src,
        payoutDate: "2026-10-31",
        amount: 1000,
        instrumentsById,
      }),
    ).toEqual({ outcome: "transfer", targetInstrumentId: "cap" });
  });

  it("falls back to withdraw with structured warning on dormant future target", () => {
    const futureTarget = makeSavings("sav-future", {
      startDate: "2026-11-15",
      balanceAnchorDate: "2026-11-15",
    });
    const source = makeTermDeposit("dep-1", {
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-future" },
    });
    const instrumentsById = toMap([futureTarget, source]);

    const dormantResult = resolveInterestRouting({
      source,
      payoutDate: "2026-11-14",
      amount: 1200,
      instrumentsById,
    });
    expect(dormantResult.outcome).toBe("withdraw_fallback");
    if (dormantResult.outcome === "withdraw_fallback") {
      expect(dormantResult.warning).toMatchObject({
        code: "routing_fallback_to_withdraw",
        reason: "target_dormant",
        sourceInstrumentId: "dep-1",
        targetInstrumentId: "sav-future",
        date: "2026-11-14",
        amount: 1200,
        currency: "RUB",
      });
    }

    const activeResult = resolveInterestRouting({
      source,
      payoutDate: "2026-11-15",
      amount: 1200,
      instrumentsById,
    });
    expect(activeResult).toEqual({
      outcome: "transfer",
      targetInstrumentId: "sav-future",
    });
  });

  it("falls back to withdraw on already-matured and same-day-maturing term deposit targets", () => {
    const target = makeTermDeposit("dep-target", {
      maturityDate: "2026-12-31",
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
    });
    const source = makeTermDeposit("dep-source", {
      interestRouting: { kind: "transfer", targetInstrumentId: "dep-target" },
    });
    const instrumentsById = toMap([target, source]);

    const sameDay = resolveInterestRouting({
      source,
      payoutDate: "2026-12-31",
      amount: 750,
      instrumentsById,
    });
    expect(sameDay.outcome).toBe("withdraw_fallback");
    if (sameDay.outcome === "withdraw_fallback") {
      expect(sameDay.warning.reason).toBe("target_matured");
    }

    const alreadyMatured = resolveInterestRouting({
      source,
      payoutDate: "2027-01-31",
      amount: 750,
      instrumentsById,
    });
    expect(alreadyMatured.outcome).toBe("withdraw_fallback");
    if (alreadyMatured.outcome === "withdraw_fallback") {
      expect(alreadyMatured.warning.reason).toBe("target_matured");
    }
  });

  it("falls back to withdraw on self-cycle, multi-hop cycle, missing target, non-replenishable, and cross-currency", () => {
    const selfLoop = makeSavings("self", {
      interestRouting: { kind: "transfer", targetInstrumentId: "self" },
    });
    const a = makeSavings("a", {
      interestRouting: { kind: "transfer", targetInstrumentId: "b" },
    });
    const b = makeSavings("b", {
      interestRouting: { kind: "transfer", targetInstrumentId: "a" },
    });
    const missing = makeTermDeposit("missing", {
      interestRouting: { kind: "transfer", targetInstrumentId: "nope" },
    });
    const closed = makeTermDeposit("closed", {
      capabilities: { replenishable: false, partialWithdrawalAllowed: false },
    });
    const toClosed = makeTermDeposit("to-closed", {
      interestRouting: { kind: "transfer", targetInstrumentId: "closed" },
    });
    const usd = makeTermDeposit("usd", {
      currency: "USD",
      interestRouting: { kind: "transfer", targetInstrumentId: "closed" },
    });
    const instrumentsById = toMap([
      selfLoop,
      a,
      b,
      missing,
      closed,
      toClosed,
      usd,
    ]);
    const cyclicIds = detectRoutingCycles([
      selfLoop,
      a,
      b,
      missing,
      closed,
      toClosed,
      usd,
    ]);

    const checkReason = (
      source: ProjectionInstrument,
      expectedReason: string,
      usePrecomputedCycles = true,
    ) => {
      const res = resolveInterestRouting({
        source,
        payoutDate: "2026-10-31",
        amount: 100,
        instrumentsById,
        cyclicInstrumentIds: usePrecomputedCycles ? cyclicIds : undefined,
      });
      expect(res.outcome).toBe("withdraw_fallback");
      if (res.outcome === "withdraw_fallback") {
        expect(res.warning.reason).toBe(expectedReason);
      }
    };

    checkReason(selfLoop, "self_cycle");
    checkReason(a, "routing_cycle", true);
    checkReason(a, "routing_cycle", false);
    checkReason(missing, "missing_target");
    checkReason(toClosed, "target_not_replenishable");
    checkReason(usd, "currency_mismatch");
  });

  it("falls back to withdraw when a non-cyclic source routes into a cyclic target", () => {
    const a = makeSavings("a", {
      interestRouting: { kind: "transfer", targetInstrumentId: "b" },
    });
    const b = makeSavings("b", {
      interestRouting: { kind: "transfer", targetInstrumentId: "a" },
    });
    const feeder = makeTermDeposit("feeder", {
      interestRouting: { kind: "transfer", targetInstrumentId: "a" },
    });

    const graph = buildRoutingGraph([feeder, a, b]);
    expect(graph.cyclicInstrumentIds.has("feeder")).toBe(false);

    const withGraph = resolveInterestRouting({
      source: feeder,
      payoutDate: "2026-10-31",
      amount: 250,
      instrumentsById: graph.instrumentsById,
      cyclicInstrumentIds: graph.cyclicInstrumentIds,
    });
    expect(withGraph.outcome).toBe("withdraw_fallback");
    if (withGraph.outcome === "withdraw_fallback") {
      expect(withGraph.warning.reason).toBe("routing_cycle");
    }

    const withoutSet = resolveInterestRouting({
      source: feeder,
      payoutDate: "2026-10-31",
      amount: 250,
      instrumentsById: graph.instrumentsById,
    });
    expect(withoutSet.outcome).toBe("withdraw_fallback");
    if (withoutSet.outcome === "withdraw_fallback") {
      expect(withoutSet.warning.reason).toBe("routing_cycle");
    }
  });

  it("throws RangeError if target startDate or maturityDate is invalid", () => {
    const badStartTarget = makeSavings("bad-start", {
      startDate: "2026-02-29" as CalendarDate,
    });
    const badMaturityTarget = makeTermDeposit("bad-maturity", {
      maturityDate: "2026-04-31" as CalendarDate,
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
    });
    const srcToBadStart = makeTermDeposit("src-1", {
      interestRouting: { kind: "transfer", targetInstrumentId: "bad-start" },
    });
    const srcToBadMaturity = makeTermDeposit("src-2", {
      interestRouting: {
        kind: "transfer",
        targetInstrumentId: "bad-maturity",
      },
    });
    const instrumentsById = toMap([
      badStartTarget,
      badMaturityTarget,
      srcToBadStart,
      srcToBadMaturity,
    ]);

    expect(() =>
      resolveInterestRouting({
        source: srcToBadStart,
        payoutDate: "2026-10-31",
        amount: 100,
        instrumentsById,
      }),
    ).toThrow(RangeError);

    expect(() =>
      resolveInterestRouting({
        source: srcToBadMaturity,
        payoutDate: "2026-10-31",
        amount: 100,
        instrumentsById,
      }),
    ).toThrow(RangeError);
  });
});
