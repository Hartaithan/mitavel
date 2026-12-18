import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  InstrumentDraftStatus,
  InstrumentDraftStatusMap,
  PortfolioSnapshot,
} from "@/store/models/portfolio";
import { isPlainObject } from "@/utils/guards";

type PlainRecord = Readonly<Record<string, unknown>>;
type MutableDraftStatusMap = Record<InstrumentId, InstrumentDraftStatus>;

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

interface InstrumentComparison {
  readonly draftStatusById: InstrumentDraftStatusMap;
  readonly instrumentsEqual: boolean;
}

const analyzeInstruments = (
  workingInstruments: readonly ProjectionInstrument[],
  baselineInstruments: readonly ProjectionInstrument[],
): InstrumentComparison => {
  const baselineById = new Map<InstrumentId, ProjectionInstrument>();
  for (const instrument of baselineInstruments) {
    baselineById.set(instrument.id, instrument);
  }

  const statusById: MutableDraftStatusMap = {};
  let instrumentsEqual =
    workingInstruments.length === baselineInstruments.length;

  for (let index = 0; index < workingInstruments.length; index += 1) {
    const instrument = workingInstruments[index];
    const baselineInstrument = baselineById.get(instrument.id);
    if (baselineInstrument === undefined) {
      statusById[instrument.id] = "new";
      instrumentsEqual = false;
      continue;
    }
    const isUnchanged = areValuesEqual(instrument, baselineInstrument);
    statusById[instrument.id] = isUnchanged ? "unchanged" : "edited";
    if (!isUnchanged || baselineInstruments[index]?.id !== instrument.id) {
      instrumentsEqual = false;
    }
  }

  return { draftStatusById: statusById, instrumentsEqual };
};

export const computeDraftStatusById = (
  workingDraft: PortfolioSnapshot,
  savedBaseline: PortfolioSnapshot,
): InstrumentDraftStatusMap =>
  analyzeInstruments(workingDraft.instruments, savedBaseline.instruments)
    .draftStatusById;

export interface DraftDirtyState {
  readonly isDirty: boolean;
  readonly draftStatusById: InstrumentDraftStatusMap;
}

export const computeDraftDirtyState = (
  workingDraft: PortfolioSnapshot,
  savedBaseline: PortfolioSnapshot,
): DraftDirtyState => {
  const { draftStatusById, instrumentsEqual } = analyzeInstruments(
    workingDraft.instruments,
    savedBaseline.instruments,
  );
  if (!instrumentsEqual) {
    return { isDirty: true, draftStatusById };
  }
  const { instruments: _workingInstruments, ...restWorking } = workingDraft;
  const { instruments: _baselineInstruments, ...restBaseline } = savedBaseline;
  return {
    isDirty: !areObjectsEqual(restWorking, restBaseline),
    draftStatusById,
  };
};
