import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { assertCalendarDate } from "@/features/projection-engine/utils/calendar-date";
import type { PersistenceFallbackReason } from "@/store/schema/migrations";
import type {
  PersistedPortfolioData,
  PortfolioSnapshot,
} from "@/store/schema/portfolio-schema";
import type { SyncKeyValueStorage } from "@/store/storage/sync-storage-core";

export type { PersistenceFallbackReason } from "@/store/schema/migrations";
export type {
  PersistedPortfolioData,
  PersistedPortfolioEnvelope,
  PortfolioSnapshot,
} from "@/store/schema/portfolio-schema";

export const PORTFOLIO_STORAGE_KEY = "mitavel.portfolio";
export const SETTINGS_STORAGE_KEY = "mitavel.settings";
export const BACKUP_KEY_SUFFIX = ".backup";

export const getBackupStorageKey = (key: string): string =>
  `${key}${BACKUP_KEY_SUFFIX}`;

export interface PersistenceRecoveryNone {
  readonly kind: "none";
}

export interface PersistenceRecoveryMigrated {
  readonly kind: "migrated";
  readonly fromVersion: number;
  readonly toVersion: number;
}

export interface PersistenceRecoveryRecovered {
  readonly kind: "recovered";
  readonly reason: PersistenceFallbackReason;
  readonly backupCreated: boolean;
}

export type PersistenceRecoveryStatus =
  | PersistenceRecoveryNone
  | PersistenceRecoveryMigrated
  | PersistenceRecoveryRecovered;

export const RECOVERY_STATUS_NONE: PersistenceRecoveryNone = Object.freeze({
  kind: "none",
});

export const DEFAULT_HORIZON_MONTHS = 18;

export type CalendarDateClock = () => CalendarDate;

export const getTodayCalendarDate = (): CalendarDate => {
  const now = new Date();
  const year = String(now.getFullYear()).padStart(4, "0");
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return assertCalendarDate(`${year}-${month}-${day}`, "today calendar date");
};

export const createEmptyPortfolioSnapshot = (
  calculationAnchorDate: CalendarDate = getTodayCalendarDate(),
): PortfolioSnapshot => ({
  instruments: [],
  cashFlowRules: [],
  calculationAnchorDate,
  horizonMonths: DEFAULT_HORIZON_MONTHS,
});

export const createDefaultPersistedPortfolioData = (
  calculationAnchorDate: CalendarDate = getTodayCalendarDate(),
): PersistedPortfolioData => ({
  savedBaseline: createEmptyPortfolioSnapshot(calculationAnchorDate),
  workingDraft: createEmptyPortfolioSnapshot(calculationAnchorDate),
});

export interface PersistedEnvelope {
  readonly schemaVersion: number;
}

export interface PersistenceStatusSlice {
  readonly recoveryStatus: PersistenceRecoveryStatus;
  readonly storageUnavailable: boolean;
  readonly clearRecoveryStatus: () => void;
}

export interface ReplacePortfolioOptions {
  readonly commitAsBaseline?: boolean;
}

export interface PortfolioStoreOptions {
  readonly storage?: SyncKeyValueStorage;
  readonly now?: CalendarDateClock;
}

export interface SettingsStoreOptions {
  readonly storage?: SyncKeyValueStorage;
}

export interface PortfolioState extends PersistenceStatusSlice {
  readonly savedBaseline: PortfolioSnapshot;
  readonly workingDraft: PortfolioSnapshot;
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
