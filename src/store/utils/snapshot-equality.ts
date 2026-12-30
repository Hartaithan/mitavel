import type {
  CashFlowDraftStatusMap,
  DraftDirtyState,
  DraftItemStatus,
  InstrumentDraftStatusMap,
  PortfolioSnapshot,
} from "@/store/models/portfolio";
import { isPlainObject } from "@/utils/guards";

type PlainRecord = Readonly<Record<string, unknown>>;
type MutableDraftStatusMap = Record<string, DraftItemStatus>;

interface Identifiable {
  readonly id: string;
}

interface CollectionComparison {
  readonly statusById: Readonly<Record<string, DraftItemStatus>>;
  readonly isEqual: boolean;
}

const areArraysEqual = (
  left: readonly unknown[],
  right: readonly unknown[],
): boolean => {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index += 1) {
    if (!areValuesEqual(left[index], right[index])) return false;
  }
  return true;
};

// treat omitted properties and explicit undefined values identically
const areObjectsEqual = (left: PlainRecord, right: PlainRecord): boolean => {
  for (const key of Object.keys(left)) {
    const leftValue = left[key];
    if (leftValue === undefined) {
      if (Object.hasOwn(right, key) && right[key] !== undefined) return false;
      continue;
    }
    if (!Object.hasOwn(right, key)) return false;
    if (!areValuesEqual(leftValue, right[key])) return false;
  }

  for (const key of Object.keys(right)) {
    if (right[key] === undefined) continue;
    if (!Object.hasOwn(left, key)) return false;
  }

  return true;
};

const areValuesEqual = (left: unknown, right: unknown): boolean => {
  if (left === right || (Number.isNaN(left) && Number.isNaN(right))) {
    return true;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right)) return false;
    return areArraysEqual(left, right);
  }
  if (!isPlainObject(left) || !isPlainObject(right)) return false;
  return areObjectsEqual(left, right);
};

export const arePortfolioSnapshotsEqual = (
  left: PortfolioSnapshot,
  right: PortfolioSnapshot,
): boolean => areValuesEqual(left, right);

// classify items by id and treat order changes or removals as dirty
const analyzeCollectionById = <T extends Identifiable>(
  workingItems: readonly T[],
  baselineItems: readonly T[],
): CollectionComparison => {
  const baselineById = new Map<string, T>();
  for (const item of baselineItems) {
    baselineById.set(item.id, item);
  }

  const statusById: MutableDraftStatusMap = {};
  let isEqual = workingItems.length === baselineItems.length;

  for (let index = 0; index < workingItems.length; index += 1) {
    const item = workingItems[index];
    const baselineItem = baselineById.get(item.id);
    if (baselineItem === undefined) {
      statusById[item.id] = "new";
      isEqual = false;
      continue;
    }
    const isUnchanged = areValuesEqual(item, baselineItem);
    statusById[item.id] = isUnchanged ? "unchanged" : "edited";
    // order changes still dirty the snapshot even when every item matches
    if (!isUnchanged || baselineItems[index]?.id !== item.id) {
      isEqual = false;
    }
  }

  return { statusById, isEqual };
};

// compare remaining top-level fields so new scalar snapshot keys are not missed
const areSnapshotScalarFieldsEqual = (
  left: PortfolioSnapshot,
  right: PortfolioSnapshot,
): boolean => {
  const { instruments: _li, cashFlowRules: _lr, ...leftRest } = left;
  const { instruments: _ri, cashFlowRules: _rr, ...rightRest } = right;
  return areObjectsEqual(leftRest, rightRest);
};

export const computeDraftStatusById = (
  workingDraft: PortfolioSnapshot,
  savedBaseline: PortfolioSnapshot,
): InstrumentDraftStatusMap =>
  analyzeCollectionById(workingDraft.instruments, savedBaseline.instruments)
    .statusById;

export const computeCashFlowDraftStatusById = (
  workingDraft: PortfolioSnapshot,
  savedBaseline: PortfolioSnapshot,
): CashFlowDraftStatusMap =>
  analyzeCollectionById(workingDraft.cashFlowRules, savedBaseline.cashFlowRules)
    .statusById;

// full dirty recomputation used on hydration and baseline lifecycle commits
export const computeDraftDirtyState = (
  workingDraft: PortfolioSnapshot,
  savedBaseline: PortfolioSnapshot,
): DraftDirtyState => {
  const instruments = analyzeCollectionById(
    workingDraft.instruments,
    savedBaseline.instruments,
  );
  const cashFlows = analyzeCollectionById(
    workingDraft.cashFlowRules,
    savedBaseline.cashFlowRules,
  );
  const isDirty =
    !instruments.isEqual ||
    !cashFlows.isEqual ||
    !areSnapshotScalarFieldsEqual(workingDraft, savedBaseline);

  return {
    isDirty,
    draftStatusById: instruments.statusById,
    cashFlowDraftStatusById: cashFlows.statusById,
  };
};
