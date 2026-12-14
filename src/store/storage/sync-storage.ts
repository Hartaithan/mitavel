import {
  createMemoryStorage,
  type SyncKeyValueStorage,
} from "@/store/storage/sync-storage-core";

export const syncStorage: SyncKeyValueStorage = createMemoryStorage();
