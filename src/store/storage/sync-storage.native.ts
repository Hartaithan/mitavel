import type {
  RawSyncStorageBackend,
  SyncKeyValueStorage,
} from "@/store/models/storage";
import { createSafeSyncStorage } from "@/store/storage/sync-storage-core";
import { Storage } from "expo-sqlite/kv-store";

export interface NativeKvStoreBackend {
  readonly getItemSync: (key: string) => string | null;
  readonly setItemSync: (key: string, value: string) => void;
  readonly removeItemSync: (key: string) => void;
}

const adaptNativeStore = (
  store: NativeKvStoreBackend,
): RawSyncStorageBackend => ({
  getItem: (key) => store.getItemSync(key),
  setItem: (key, value) => store.setItemSync(key, value),
  removeItem: (key) => store.removeItemSync(key),
});

export const createNativeSyncStorage = (
  resolveNativeStore: () => NativeKvStoreBackend | null = () => Storage,
): SyncKeyValueStorage =>
  createSafeSyncStorage(() => {
    const nativeStore = resolveNativeStore();
    if (!nativeStore) return null;
    return adaptNativeStore(nativeStore);
  });

export const syncStorage: SyncKeyValueStorage = createNativeSyncStorage();
