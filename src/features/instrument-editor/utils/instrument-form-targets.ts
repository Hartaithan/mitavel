import type {
  GetCompatibleMaturityTargetsParams,
  GetCompatibleRoutingTargetsParams,
  InstrumentReferenceSummary,
} from "@/features/instrument-editor/models/instrument-form";
import {
  getMaturityTargetId,
  getRoutingTargetId,
} from "@/features/instrument-editor/utils/instrument-predicates";
import { isTermDeposit } from "@/features/projection-engine/engine/predicates";
import type {
  InstrumentId,
  ProjectionInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import { isValidCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { indexById } from "@/utils/collection";

// check whether adding sourceId -> candidateId creates or enters a routing cycle
const wouldCreateRoutingCycle = (
  sourceId: InstrumentId,
  candidateId: InstrumentId,
  instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>,
): boolean => {
  const visited = new Set<InstrumentId>([sourceId]);
  let cursor: InstrumentId | undefined = candidateId;

  while (cursor !== undefined) {
    if (visited.has(cursor)) return true;
    visited.add(cursor);
    const node = instrumentsById.get(cursor);
    const nextTargetId =
      node !== undefined ? getRoutingTargetId(node) : undefined;
    if (nextTargetId === undefined) return false;
    cursor = nextTargetId;
  }

  return false;
};

export const getCompatibleRoutingTargets = ({
  instruments,
  currentId,
  currency,
}: GetCompatibleRoutingTargetsParams): readonly ProjectionInstrument[] => {
  const instrumentsById = indexById(instruments);

  return instruments.filter(
    (candidate) =>
      candidate.id !== currentId &&
      candidate.currency === currency &&
      candidate.capabilities.replenishable &&
      !wouldCreateRoutingCycle(currentId, candidate.id, instrumentsById),
  );
};

export const getCompatibleMaturityTransferTargets = ({
  instruments,
  currentId,
  currency,
  maturityDate,
}: GetCompatibleMaturityTargetsParams): readonly ProjectionInstrument[] => {
  if (!isValidCalendarDate(maturityDate)) return [];

  return instruments.filter((candidate) => {
    if (candidate.id === currentId) return false;
    if (candidate.currency !== currency) return false;
    if (!candidate.capabilities.replenishable) return false;
    if (candidate.startDate > maturityDate) return false;
    if (candidate.kind === "term_deposit") {
      return candidate.maturityDate > maturityDate;
    }
    return true;
  });
};

export const getCompatibleRolloverTargets = ({
  instruments,
  currentId,
  currency,
  maturityDate,
}: GetCompatibleMaturityTargetsParams): readonly ProjectionInstrument[] => {
  if (!isValidCalendarDate(maturityDate)) return [];

  return instruments.filter(
    (candidate) =>
      candidate.id !== currentId &&
      candidate.currency === currency &&
      candidate.startDate === maturityDate,
  );
};

export const findInstrumentReferences = (
  snapshot: PortfolioSnapshot,
  targetId: InstrumentId,
): InstrumentReferenceSummary => {
  const routingSources = snapshot.instruments.filter(
    (instrument) =>
      instrument.id !== targetId && getRoutingTargetId(instrument) === targetId,
  );

  const maturitySources = snapshot.instruments.filter(
    (instrument): instrument is TermDepositInstrument =>
      instrument.id !== targetId &&
      isTermDeposit(instrument) &&
      getMaturityTargetId(instrument) === targetId,
  );

  const cashFlowRules = snapshot.cashFlowRules.filter(
    (rule) => rule.targetInstrumentId === targetId,
  );

  return {
    hasReferences:
      routingSources.length > 0 ||
      maturitySources.length > 0 ||
      cashFlowRules.length > 0,
    routingSources,
    maturitySources,
    cashFlowRules,
  };
};
