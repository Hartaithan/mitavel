import type {
  RawSyncStorageBackend,
  SyncKeyValueStorage,
} from "@/store/models/storage";
import { createSafeSyncStorage } from "@/store/storage/sync-storage-core";

export interface WebStorageBackend {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
  readonly removeItem: (key: string) => void;
}

const getDefaultWebStorage = (): WebStorageBackend | null => {
  if (typeof window === "undefined") return null;
  return window.localStorage ?? null;
};

const adaptWebStorage = (
  storage: WebStorageBackend,
): RawSyncStorageBackend => ({
  getItem: (key) => storage.getItem(key),
  setItem: (key, value) => storage.setItem(key, value),
  removeItem: (key) => storage.removeItem(key),
});

export const createWebSyncStorage = (
  resolveWebStorage: () => WebStorageBackend | null = getDefaultWebStorage,
): SyncKeyValueStorage =>
  createSafeSyncStorage(() => {
    const storage = resolveWebStorage();
    if (!storage) return null;
    return adaptWebStorage(storage);
  });

export const syncStorage: SyncKeyValueStorage = createWebSyncStorage();
