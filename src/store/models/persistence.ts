import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { PersistenceFallbackReason } from "@/store/models/migrations";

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

export interface PersistedEnvelope {
  readonly schemaVersion: number;
}

export interface PersistenceStatusSlice {
  readonly recoveryStatus: PersistenceRecoveryStatus;
  readonly storageUnavailable: boolean;
  readonly clearRecoveryStatus: () => void;
}

export type CalendarDateClock = () => CalendarDate;
