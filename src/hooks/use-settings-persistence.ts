import type { PersistenceRecoveryStatus } from "@/store/models/persistence";
import { useSettingsStore } from "@/store/settings";

export const useSettingsRecoveryStatus = (): PersistenceRecoveryStatus =>
  useSettingsStore((state) => state.recoveryStatus);

export const useSettingsStorageUnavailable = (): boolean =>
  useSettingsStore((state) => state.storageUnavailable);

export const useClearSettingsRecoveryStatus = (): (() => void) =>
  useSettingsStore((state) => state.clearRecoveryStatus);
