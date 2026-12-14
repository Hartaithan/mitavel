import type { SyncKeyValueStorage } from "@/store/models/storage";
import { createMemoryStorage } from "@/store/storage/sync-storage-core";

export const syncStorage: SyncKeyValueStorage = createMemoryStorage();
