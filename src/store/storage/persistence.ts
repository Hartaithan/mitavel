import {
  BACKUP_KEY_SUFFIX,
  RECOVERY_STATUS_NONE,
} from "@/store/constants/persistence";
import type {
  MigrationOkResult,
  MigrationResult,
  PersistenceFallbackReason,
} from "@/store/models/migrations";
import type {
  PersistedEnvelope,
  PersistenceRecoveryStatus,
  PersistenceStatusSlice,
} from "@/store/models/persistence";
import type { SyncKeyValueStorage } from "@/store/models/storage";

interface BackupAttemptResult {
  readonly backupCreated: boolean;
  readonly writeFailed: boolean;
}

export const getBackupStorageKey = (key: string): string =>
  `${key}${BACKUP_KEY_SUFFIX}`;

const isStorageUnavailable = (storage: SyncKeyValueStorage): boolean => {
  try {
    return storage.isUnavailable();
  } catch {
    return true;
  }
};

// write raw payload to <key>.backup only when no backup exists yet
const preserveRawBackup = (
  storage: SyncKeyValueStorage,
  key: string,
  raw: string,
): BackupAttemptResult => {
  const backupKey = getBackupStorageKey(key);
  let existingBackup: string | null;
  try {
    existingBackup = storage.getItem(backupKey);
  } catch {
    return { backupCreated: false, writeFailed: true };
  }

  if (existingBackup !== null) {
    return { backupCreated: false, writeFailed: false };
  }

  try {
    storage.setItem(backupKey, raw);
  } catch {
    return { backupCreated: false, writeFailed: true };
  }

  if (isStorageUnavailable(storage)) {
    return { backupCreated: false, writeFailed: true };
  }

  return { backupCreated: true, writeFailed: false };
};

export interface SavePersistedStateParams<T extends PersistedEnvelope> {
  readonly storage: SyncKeyValueStorage;
  readonly key: string;
  readonly envelope: T;
}

export interface SavePersistedStateResult {
  readonly storageUnavailable: boolean;
}

export const savePersistedState = <T extends PersistedEnvelope>({
  storage,
  key,
  envelope,
}: SavePersistedStateParams<T>): SavePersistedStateResult => {
  const serialized = JSON.stringify(envelope);
  try {
    storage.setItem(key, serialized);
    return { storageUnavailable: isStorageUnavailable(storage) };
  } catch {
    return { storageUnavailable: true };
  }
};

const resolveNonOkMigration = <T extends PersistedEnvelope>(
  storage: SyncKeyValueStorage,
  key: string,
  raw: string,
  result: Exclude<
    MigrationResult<T, PersistenceFallbackReason>,
    MigrationOkResult<T>
  >,
  createDefault: () => T,
): LoadedPersistedState<T> => {
  const backup = preserveRawBackup(storage, key, raw);
  if (result.kind === "migrated") {
    const write = savePersistedState({ storage, key, envelope: result.data });
    return {
      data: result.data,
      recoveryStatus: {
        kind: "migrated",
        fromVersion: result.fromVersion,
        toVersion: result.toVersion,
      },
      storageUnavailable: backup.writeFailed || write.storageUnavailable,
    };
  }

  return {
    data: result.kind === "partial_recovery" ? result.data : createDefault(),
    recoveryStatus: {
      kind: "recovered",
      reason: result.reason,
      backupCreated: backup.backupCreated,
    },
    storageUnavailable: backup.writeFailed || isStorageUnavailable(storage),
  };
};

export interface LoadPersistedStateParams<T extends PersistedEnvelope> {
  readonly storage: SyncKeyValueStorage;
  readonly key: string;
  readonly migrate: (
    rawJson: string,
  ) => MigrationResult<T, PersistenceFallbackReason>;
  readonly createDefault: () => T;
}

export interface LoadedPersistedState<T> {
  readonly data: T;
  readonly recoveryStatus: PersistenceRecoveryStatus;
  readonly storageUnavailable: boolean;
}

export const loadPersistedState = <T extends PersistedEnvelope>({
  storage,
  key,
  migrate,
  createDefault,
}: LoadPersistedStateParams<T>): LoadedPersistedState<T> => {
  let raw: string | null;
  try {
    raw = storage.getItem(key);
  } catch {
    return {
      data: createDefault(),
      recoveryStatus: RECOVERY_STATUS_NONE,
      storageUnavailable: true,
    };
  }

  if (raw === null) {
    return {
      data: createDefault(),
      recoveryStatus: RECOVERY_STATUS_NONE,
      storageUnavailable: isStorageUnavailable(storage),
    };
  }

  const result = migrate(raw);
  if (result.kind === "ok") {
    return {
      data: result.data,
      recoveryStatus: RECOVERY_STATUS_NONE,
      storageUnavailable: isStorageUnavailable(storage),
    };
  }

  return resolveNonOkMigration(storage, key, raw, result, createDefault);
};

// build a no-op-guarded action that resets recoveryStatus to none
export const createClearRecoveryStatus =
  <T extends Pick<PersistenceStatusSlice, "recoveryStatus">>(
    get: () => T,
    set: (partial: Pick<PersistenceStatusSlice, "recoveryStatus">) => void,
  ): (() => void) =>
  () => {
    if (get().recoveryStatus.kind === "none") return;
    set({ recoveryStatus: RECOVERY_STATUS_NONE });
  };
