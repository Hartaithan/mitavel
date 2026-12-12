import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  ResolvedInterestRouting,
  RoutingFallbackReason,
  RoutingGraph,
  RoutingValidationError,
  RoutingValidationResult,
} from "@/features/projection-engine/models/simulation";
import { assertCalendarDate } from "@/features/projection-engine/utils/calendar-date";

export interface ResolveInterestRoutingParams {
  readonly source: ProjectionInstrument;
  readonly payoutDate: CalendarDate;
  readonly amount: number;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly cyclicInstrumentIds?: ReadonlySet<InstrumentId>;
}

// compare two instruments by ascii id for deterministic ordering
const compareInstrumentIds = (
  left: ProjectionInstrument,
  right: ProjectionInstrument,
): number => {
  if (left.id < right.id) return -1;
  if (left.id > right.id) return 1;
  return 0;
};

// extract transfer target id when routing kind is transfer
const getTransferTargetId = (
  instrument: ProjectionInstrument,
): InstrumentId | undefined => {
  if (instrument.interestRouting.kind !== "transfer") {
    return undefined;
  }
  return instrument.interestRouting.targetInstrumentId;
};

interface CycleScanResult {
  readonly cyclicInstrumentIds: Set<InstrumentId>;
  readonly cyclePaths: readonly (readonly InstrumentId[])[];
}

// run deterministic 3-color dfs over transfer edges to collect cycles and cycle paths
const scanRoutingCycles = (
  sortedInstruments: readonly ProjectionInstrument[],
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): CycleScanResult => {
  // initialize 3-color state map: 0 = unvisited, 1 = visiting, 2 = visited
  const color = new Map<InstrumentId, 0 | 1 | 2>();
  const cyclicInstrumentIds = new Set<InstrumentId>();
  const cyclePaths: (readonly InstrumentId[])[] = [];

  for (const instrument of sortedInstruments) {
    color.set(instrument.id, 0);
  }

  // walk each unvisited chain along outgoing transfer edges
  for (const start of sortedInstruments) {
    if (color.get(start.id) !== 0) {
      continue;
    }

    const path: InstrumentId[] = [];
    const indexByNode = new Map<InstrumentId, number>();
    let current: ProjectionInstrument | undefined = start;

    while (current !== undefined) {
      const state = color.get(current.id);
      // stop when reaching an already completed subgraph
      if (state === 2) {
        break;
      }

      // extract cycle slice when revisiting a visiting node on current path
      if (state === 1) {
        const cycleStartIndex = indexByNode.get(current.id);
        if (cycleStartIndex !== undefined) {
          const cycleNodes = path.slice(cycleStartIndex);
          for (const nodeId of cycleNodes) {
            cyclicInstrumentIds.add(nodeId);
          }
          cyclePaths.push([...cycleNodes, current.id]);
        }
        break;
      }

      // record visiting node and advance to transfer target
      color.set(current.id, 1);
      indexByNode.set(current.id, path.length);
      path.push(current.id);

      const targetId = getTransferTargetId(current);
      if (targetId === undefined) {
        current = undefined;
      } else {
        current = instrumentsById.get(targetId);
      }
    }

    // mark all nodes on walked chain as visited
    for (const visitedId of path) {
      color.set(visitedId, 2);
    }
  }

  return { cyclicInstrumentIds, cyclePaths };
};

interface AnalyzedRoutingGraph extends RoutingGraph {
  readonly sorted: readonly ProjectionInstrument[];
  readonly cyclePaths: readonly (readonly InstrumentId[])[];
}

interface TransferFallbackFailure {
  readonly targetInstrumentId: InstrumentId;
  readonly reason: RoutingFallbackReason;
  readonly message: string;
}

// reject duplicate instrument ids before building graph maps
const assertUniqueInstrumentIds = (
  instruments: readonly ProjectionInstrument[],
): void => {
  const seen = new Set<InstrumentId>();
  for (const instrument of instruments) {
    if (seen.has(instrument.id)) {
      throw new RangeError(`Duplicate instrument ID: "${instrument.id}".`);
    }
    seen.add(instrument.id);
  }
};

// build deterministic sorted map and detect all routing cycles in one pass
const analyzeRoutingGraph = (
  instruments: readonly ProjectionInstrument[],
): AnalyzedRoutingGraph => {
  // validate id uniqueness before indexing
  assertUniqueInstrumentIds(instruments);
  // sort instruments and build lookup map
  const sorted = [...instruments].sort(compareInstrumentIds);
  const instrumentsById = new Map<InstrumentId, ProjectionInstrument>();
  for (const instrument of sorted) {
    instrumentsById.set(instrument.id, instrument);
  }

  // scan transfer edges for cycles
  const { cyclicInstrumentIds, cyclePaths } = scanRoutingCycles(
    sorted,
    instrumentsById,
  );

  return {
    sorted,
    instrumentsById,
    cyclicInstrumentIds,
    cyclePaths,
  };
};

// check whether startId directly belongs to a routing cycle without precomputed cycle set
const isNodeInCycle = (
  startId: InstrumentId,
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): boolean => {
  const visited = new Set<InstrumentId>();
  let currentId: InstrumentId | undefined = startId;

  while (currentId !== undefined) {
    const current = instrumentsById.get(currentId);
    if (!current) return false;

    const nextId = getTransferTargetId(current);
    if (nextId === undefined) return false;
    if (nextId === startId) return true;
    if (visited.has(nextId)) return false;

    visited.add(nextId);
    currentId = nextId;
  }

  return false;
};

// build a withdraw_fallback resolution with structured simulation warning
const createWithdrawFallback = (
  source: ProjectionInstrument,
  targetInstrumentId: InstrumentId,
  payoutDate: CalendarDate,
  amount: number,
  reason: RoutingFallbackReason,
  message: string,
): ResolvedInterestRouting => ({
  outcome: "withdraw_fallback",
  warning: {
    code: "routing_fallback_to_withdraw",
    date: payoutDate,
    sourceInstrumentId: source.id,
    targetInstrumentId,
    reason,
    amount,
    currency: source.currency,
    message,
  },
});

// evaluate transfer target constraints and return fallback failure details if blocked
const findTransferFallbackFailure = (
  source: ProjectionInstrument,
  targetId: InstrumentId,
  payoutDate: CalendarDate,
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
  cyclicInstrumentIds?: ReadonlySet<InstrumentId>,
): TransferFallbackFailure | undefined => {
  // reject direct self-transfer
  if (targetId === source.id) {
    return {
      targetInstrumentId: targetId,
      reason: "self_cycle",
      message: `Routing from "${source.id}" to itself fell back to withdraw.`,
    };
  }

  // reject transfer into a cyclic target
  const targetInCycle = cyclicInstrumentIds
    ? cyclicInstrumentIds.has(targetId)
    : isNodeInCycle(targetId, instrumentsById);
  if (targetInCycle) {
    return {
      targetInstrumentId: targetId,
      reason: "routing_cycle",
      message: `Routing from "${source.id}" to "${targetId}" enters a cycle and fell back to withdraw.`,
    };
  }

  // verify target exists in portfolio
  const target = instrumentsById.get(targetId);
  if (!target) {
    return {
      targetInstrumentId: targetId,
      reason: "missing_target",
      message: `Routing target "${targetId}" for "${source.id}" was not found and fell back to withdraw.`,
    };
  }

  // reject cross-currency transfer
  if (target.currency !== source.currency) {
    return {
      targetInstrumentId: target.id,
      reason: "currency_mismatch",
      message: `Cross-currency routing from "${source.id}" (${source.currency}) to "${target.id}" (${target.currency}) fell back to withdraw.`,
    };
  }

  // reject non-replenishable target
  if (!target.capabilities.replenishable) {
    return {
      targetInstrumentId: target.id,
      reason: "target_not_replenishable",
      message: `Routing target "${target.id}" is not replenishable and fell back to withdraw.`,
    };
  }

  // reject dormant target before its startDate
  const targetStartDate = assertCalendarDate(
    target.startDate,
    `target "${target.id}" startDate`,
  );
  if (payoutDate < targetStartDate) {
    return {
      targetInstrumentId: target.id,
      reason: "target_dormant",
      message: `Routing target "${target.id}" is dormant on ${payoutDate} and fell back to withdraw.`,
    };
  }

  // reject already-matured or same-day-maturing term deposit target
  if (target.kind === "term_deposit") {
    const targetMaturityDate = assertCalendarDate(
      target.maturityDate,
      `target "${target.id}" maturityDate`,
    );
    if (targetMaturityDate <= payoutDate) {
      return {
        targetInstrumentId: target.id,
        reason: "target_matured",
        message: `Routing target "${target.id}" matured on ${targetMaturityDate} and fell back to withdraw.`,
      };
    }
  }

  return undefined;
};

// build deterministic routing graph and reject duplicate instrument IDs
export const buildRoutingGraph = (
  instruments: readonly ProjectionInstrument[],
): RoutingGraph => {
  const { instrumentsById, cyclicInstrumentIds } =
    analyzeRoutingGraph(instruments);
  return { instrumentsById, cyclicInstrumentIds };
};

// detect all instrument ids that participate in a self-cycle or multi-hop routing cycle
export const detectRoutingCycles = (
  instruments: readonly ProjectionInstrument[],
): ReadonlySet<InstrumentId> =>
  buildRoutingGraph(instruments).cyclicInstrumentIds;

// validate interest routing graph for self-cycles, multi-hop cycles, missing targets,
// non-replenishable targets, and cross-currency transfers
export const validateInterestRouting = (
  instruments: readonly ProjectionInstrument[],
): RoutingValidationResult => {
  // build sorted graph and scan cycles once
  const { sorted, instrumentsById, cyclicInstrumentIds, cyclePaths } =
    analyzeRoutingGraph(instruments);

  const errors: RoutingValidationError[] = [];

  // inspect each transfer edge for static target errors
  for (const source of sorted) {
    if (source.interestRouting.kind !== "transfer") {
      continue;
    }

    const targetId = source.interestRouting.targetInstrumentId;
    if (targetId === source.id) {
      errors.push({
        code: "self_cycle",
        sourceInstrumentId: source.id,
        targetInstrumentId: targetId,
        cyclePath: [source.id, targetId],
        message: `Instrument "${source.id}" cannot route interest to itself.`,
      });
      continue;
    }

    const target = instrumentsById.get(targetId);
    if (!target) {
      errors.push({
        code: "missing_target",
        sourceInstrumentId: source.id,
        targetInstrumentId: targetId,
        message: `Instrument "${source.id}" routes interest to missing target "${targetId}".`,
      });
      continue;
    }

    if (target.currency !== source.currency) {
      errors.push({
        code: "currency_mismatch",
        sourceInstrumentId: source.id,
        targetInstrumentId: target.id,
        message: `Instrument "${source.id}" (${source.currency}) cannot route interest to "${target.id}" (${target.currency}).`,
      });
    }

    if (!target.capabilities.replenishable) {
      errors.push({
        code: "target_not_replenishable",
        sourceInstrumentId: source.id,
        targetInstrumentId: target.id,
        message: `Target instrument "${target.id}" is not replenishable.`,
      });
    }
  }

  // emit multi-hop cycle errors from collected cycle paths
  for (const cyclePath of cyclePaths) {
    // self-cycles are already reported above as self_cycle
    if (cyclePath.length === 2 && cyclePath[0] === cyclePath[1]) {
      continue;
    }

    const sourceId = cyclePath[0];
    const targetId = cyclePath[1];
    errors.push({
      code: "routing_cycle",
      sourceInstrumentId: sourceId,
      targetInstrumentId: targetId,
      cyclePath,
      message: `Detected interest routing cycle: ${cyclePath.join(" -> ")}.`,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    cyclicInstrumentIds,
  };
};

// resolve runtime interest routing, falling back to withdraw with a structured warning
// when the target is cyclic, missing, non-replenishable, cross-currency, dormant, or matured
export const resolveInterestRouting = (
  params: ResolveInterestRoutingParams,
): ResolvedInterestRouting => {
  // validate payout date before checking lifecycle boundaries
  const { source, amount, instrumentsById, cyclicInstrumentIds } = params;
  const payoutDate = assertCalendarDate(params.payoutDate, "payoutDate");

  // pass through non-transfer routing outcomes directly
  if (source.interestRouting.kind === "capitalize") {
    return { outcome: "capitalize" };
  }

  if (source.interestRouting.kind === "withdraw") {
    return { outcome: "withdraw" };
  }

  // evaluate transfer target constraints and fall back to withdraw on failure
  const targetId = source.interestRouting.targetInstrumentId;
  const failure = findTransferFallbackFailure(
    source,
    targetId,
    payoutDate,
    instrumentsById,
    cyclicInstrumentIds,
  );

  if (failure) {
    return createWithdrawFallback(
      source,
      failure.targetInstrumentId,
      payoutDate,
      amount,
      failure.reason,
      failure.message,
    );
  }

  return {
    outcome: "transfer",
    targetInstrumentId: targetId,
  };
};
