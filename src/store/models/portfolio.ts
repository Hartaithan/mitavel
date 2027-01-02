import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowRule,
  CashFlowRuleId,
} from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type {
  CalendarDateClock,
  PersistenceStatusSlice,
} from "@/store/models/persistence";
import type { SyncKeyValueStorage } from "@/store/models/storage";
import type { PORTFOLIO_SCHEMA_VERSION } from "@/store/schema/portfolio-schema";

export interface PortfolioSnapshot {
  readonly instruments: readonly ProjectionInstrument[];
  readonly cashFlowRules: readonly CashFlowRule[];
  readonly calculationAnchorDate: CalendarDate;
  readonly horizonMonths: number;
}

export interface PersistedPortfolioData {
  readonly savedBaseline: PortfolioSnapshot;
  readonly workingDraft: PortfolioSnapshot;
}

export interface PersistedPortfolioEnvelope extends PersistedPortfolioData {
  readonly schemaVersion: typeof PORTFOLIO_SCHEMA_VERSION;
}

export type DraftItemStatus = "unchanged" | "new" | "edited";

export type DraftEntityKind = "instrument" | "cash_flow";

export type InstrumentDraftStatus = DraftItemStatus;

export type InstrumentDraftStatusMap = Readonly<
  Record<InstrumentId, DraftItemStatus>
>;

export type CashFlowDraftStatusMap = Readonly<
  Record<CashFlowRuleId, DraftItemStatus>
>;

// precomputed write-time slice embedded in PortfolioState for UI selectors
export interface DraftDirtyState {
  readonly isDirty: boolean;
  readonly draftStatusById: InstrumentDraftStatusMap;
  readonly cashFlowDraftStatusById: CashFlowDraftStatusMap;
}

export interface ReplacePortfolioOptions {
  readonly commitAsBaseline?: boolean;
}

export interface PortfolioStoreOptions {
  readonly storage?: SyncKeyValueStorage;
  readonly now?: CalendarDateClock;
  readonly persistenceDebounceMs?: number;
}

export interface PortfolioState
  extends PersistedPortfolioData, DraftDirtyState, PersistenceStatusSlice {
  readonly draftRevision: number;
  readonly flushPersistence: () => void;
  readonly saveDraftAsBaseline: () => void;
  readonly revertDraftToBaseline: () => void;
  readonly addInstrument: (instrument: ProjectionInstrument) => void;
  readonly updateInstrument: (instrument: ProjectionInstrument) => void;
  readonly removeInstrument: (instrumentId: string) => void;
  readonly overrideInstrumentBalance: (
    instrumentId: string,
    balance: number,
    balanceAnchorDate: CalendarDate,
  ) => void;
  readonly addCashFlowRule: (rule: CashFlowRule) => void;
  readonly updateCashFlowRule: (rule: CashFlowRule) => void;
  readonly removeCashFlowRule: (ruleId: string) => void;
  readonly setCalculationAnchorDate: (date: CalendarDate) => void;
  readonly setHorizonMonths: (horizonMonths: number) => void;
  readonly replacePortfolio: (
    snapshot: PortfolioSnapshot,
    options?: ReplacePortfolioOptions,
  ) => void;
  readonly resetPortfolio: () => void;
}
