import type {
  BalanceOverrideValidationResult,
  ComputeSimulatedBalanceParams,
  FallbackSourceNameResolver,
  OverrideAnchorDateBounds,
  OverrideDeltaPreview,
  SimulatedBalanceResult,
  ValidateBalanceOverrideParams,
} from "@/features/balance-override/models/override-balance";
import type { FormError } from "@/features/form/models/form";
import { parseDecimalInput } from "@/features/form/utils/decimal-input";
import {
  getMinAllowedBalanceAnchorDate,
  validateActiveAnchorDate,
  validateNonNegativeBalance,
} from "@/features/portfolio/utils/instrument-field-validation";
import {
  getMaturityTargetId,
  getRoutingTargetId,
  isPlannedInstrument,
} from "@/features/portfolio/utils/instrument-predicates";
import { runNativePortfolioProjection } from "@/features/projection-engine/engine/portfolio-projection";
import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import { assertCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { normalizeZero } from "@/utils/number";

const DELTA_PRECISION_LIMIT = 1e12;
const DELTA_DECIMAL_DIGITS = 10;

interface SanitizedSnapshotResult {
  readonly sanitizedSnapshot: PortfolioSnapshot;
  readonly excludedSourceNames: readonly string[];
}

interface MutableOverrideFieldErrors {
  actualBalance?: FormError;
  balanceAnchorDate?: FormError;
}

const resolveSourceDisplayName = (
  instrument: ProjectionInstrument,
  fallbackSourceName?: FallbackSourceNameResolver,
): string => {
  const trimmed = instrument.name?.trim();
  if (trimmed !== undefined && trimmed.length > 0) return trimmed;
  if (fallbackSourceName !== undefined) return fallbackSourceName(instrument);
  return instrument.id;
};

const addIncomingEdge = (
  edges: Map<InstrumentId, ProjectionInstrument[]>,
  targetId: InstrumentId,
  source: ProjectionInstrument,
): void => {
  const existing = edges.get(targetId);
  if (existing === undefined) {
    edges.set(targetId, [source]);
  } else {
    existing.push(source);
  }
};

// index interest routing and maturity transfers targeting each instrument
const buildIncomingEdgeMap = (
  instruments: readonly ProjectionInstrument[],
  targetDate: CalendarDate,
): ReadonlyMap<InstrumentId, readonly ProjectionInstrument[]> => {
  const edges = new Map<InstrumentId, ProjectionInstrument[]>();
  for (const entry of instruments) {
    if (entry.startDate > targetDate) continue;
    const routingTargetId = getRoutingTargetId(entry);
    if (routingTargetId !== undefined) {
      addIncomingEdge(edges, routingTargetId, entry);
    }
    const maturityTargetId = getMaturityTargetId(entry);
    if (
      maturityTargetId !== undefined &&
      isTermDeposit(entry) &&
      entry.maturityDate <= targetDate
    ) {
      addIncomingEdge(edges, maturityTargetId, entry);
    }
  }
  return edges;
};

// traverse upstream transfer and maturity sources with cycle protection
const findUpstreamSourceIds = (
  instruments: readonly ProjectionInstrument[],
  instrumentId: InstrumentId,
  targetDate: CalendarDate,
): ReadonlySet<InstrumentId> => {
  const incomingByTarget = buildIncomingEdgeMap(instruments, targetDate);
  const visited = new Set<InstrumentId>([instrumentId]);
  const upstreamIds = new Set<InstrumentId>();
  const queue: InstrumentId[] = [instrumentId];
  let head = 0;

  while (head < queue.length) {
    const currentId = queue[head];
    head += 1;
    const sources = incomingByTarget.get(currentId);
    if (sources === undefined) continue;
    for (const source of sources) {
      if (visited.has(source.id)) continue;
      visited.add(source.id);
      upstreamIds.add(source.id);
      queue.push(source.id);
    }
  }

  return upstreamIds;
};

// exclude instruments anchored or starting after targetDate and collect excluded upstream sources
const sanitizeSnapshotForTargetDate = (
  snapshot: PortfolioSnapshot,
  instrumentId: InstrumentId,
  targetDate: CalendarDate,
  fallbackSourceName?: FallbackSourceNameResolver,
): SanitizedSnapshotResult => {
  const upstreamIds = findUpstreamSourceIds(
    snapshot.instruments,
    instrumentId,
    targetDate,
  );
  const retainedInstruments: ProjectionInstrument[] = [];
  const excludedIds = new Set<InstrumentId>();
  const excludedSourceNames: string[] = [];

  for (const entry of snapshot.instruments) {
    if (entry.id === instrumentId) {
      retainedInstruments.push(entry);
      continue;
    }
    if (entry.balanceAnchorDate > targetDate || entry.startDate > targetDate) {
      excludedIds.add(entry.id);
      if (
        entry.startDate <= targetDate &&
        entry.balanceAnchorDate > targetDate &&
        upstreamIds.has(entry.id)
      ) {
        const displayName = resolveSourceDisplayName(entry, fallbackSourceName);
        if (!excludedSourceNames.includes(displayName)) {
          excludedSourceNames.push(displayName);
        }
      }
      continue;
    }
    retainedInstruments.push(entry);
  }

  return {
    sanitizedSnapshot: {
      ...snapshot,
      instruments: retainedInstruments,
      cashFlowRules: snapshot.cashFlowRules.filter(
        (rule) => !excludedIds.has(rule.targetInstrumentId),
      ),
    },
    excludedSourceNames,
  };
};

export const computeSimulatedBalanceOnDate = ({
  snapshot,
  instrumentId,
  targetDate,
  fallbackSourceName,
}: ComputeSimulatedBalanceParams): SimulatedBalanceResult => {
  const validTargetDate = assertCalendarDate(targetDate, "targetDate");
  const instrument = snapshot.instruments.find(
    (entry) => entry.id === instrumentId,
  );
  if (instrument === undefined) {
    throw new RangeError(`Unknown instrument id: ${instrumentId}`);
  }

  if (validTargetDate < instrument.balanceAnchorDate) {
    return { kind: "unavailable_before_anchor" };
  }
  if (validTargetDate === instrument.balanceAnchorDate) {
    return { kind: "exact", balance: normalizeZero(instrument.balance) };
  }

  // strip future-anchored instruments and orphaned cash-flow rules before roll-forward
  const { sanitizedSnapshot, excludedSourceNames } =
    sanitizeSnapshotForTargetDate(
      snapshot,
      instrumentId,
      validTargetDate,
      fallbackSourceName,
    );

  // roll sanitized snapshot forward to targetDate using openingSnapshot as simulated balance
  const projection = runNativePortfolioProjection({
    instruments: sanitizedSnapshot.instruments,
    cashFlowRules: sanitizedSnapshot.cashFlowRules,
    calculationAnchorDate: validTargetDate,
    horizonMonths: 1,
  });

  const openingEntry = projection.openingSnapshot.instruments.find(
    (entry) => entry.id === instrumentId,
  );
  if (openingEntry === undefined) {
    throw new RangeError(
      `Missing opening snapshot for instrument "${instrumentId}".`,
    );
  }

  const balance = normalizeZero(openingEntry.balance);
  if (excludedSourceNames.length > 0) {
    return { kind: "approximate", balance, excludedSourceNames };
  }
  return { kind: "exact", balance };
};

// normalize deltas within precision limit to 10 decimal places
export const resolveOverrideDeltaPreview = (
  simulatedResult: SimulatedBalanceResult,
  actualBalanceInput: string,
): OverrideDeltaPreview | null => {
  if (simulatedResult.kind === "unavailable_before_anchor") return null;
  const parsed = parseDecimalInput(actualBalanceInput);
  if (!parsed.ok || parsed.value < 0) return null;
  const rawDelta = parsed.value - simulatedResult.balance;
  const delta =
    Math.abs(rawDelta) < DELTA_PRECISION_LIMIT
      ? normalizeZero(Number(rawDelta.toFixed(DELTA_DECIMAL_DIGITS)))
      : normalizeZero(rawDelta);
  return {
    actualBalance: normalizeZero(parsed.value),
    delta,
  };
};

export const computeOverrideDelta = (
  simulatedResult: SimulatedBalanceResult,
  actualBalanceInput: string,
): number | null =>
  resolveOverrideDeltaPreview(simulatedResult, actualBalanceInput)?.delta ??
  null;

export const getOverrideAnchorDateBounds = (
  instrument: ProjectionInstrument,
  calculationAnchorDate: CalendarDate,
): OverrideAnchorDateBounds | undefined => {
  if (isPlannedInstrument(instrument, calculationAnchorDate)) {
    return undefined;
  }
  const minAllowed = getMinAllowedBalanceAnchorDate(calculationAnchorDate);
  const minDate =
    minAllowed !== undefined && minAllowed > instrument.startDate
      ? minAllowed
      : instrument.startDate;
  if (minDate > calculationAnchorDate) {
    return undefined;
  }
  return {
    minDate,
    maxDate: calculationAnchorDate,
  };
};

export const validateBalanceOverride = ({
  instrument,
  calculationAnchorDate,
  actualBalanceInput,
  balanceAnchorDate,
}: ValidateBalanceOverrideParams): BalanceOverrideValidationResult => {
  const fieldErrors: MutableOverrideFieldErrors = {};
  const balanceResult = validateNonNegativeBalance(actualBalanceInput);
  if (!balanceResult.ok) {
    fieldErrors.actualBalance = balanceResult.error;
  }
  const anchorResult = validateActiveAnchorDate(
    balanceAnchorDate,
    instrument.startDate,
    calculationAnchorDate,
  );
  if (!anchorResult.ok) {
    fieldErrors.balanceAnchorDate = anchorResult.error;
  }

  if (!balanceResult.ok || !anchorResult.ok) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    balance: balanceResult.value,
    balanceAnchorDate: anchorResult.value,
  };
};
