export interface SyncKeyValueStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
  readonly removeItem: (key: string) => void;
  readonly isUnavailable: () => boolean;
}

export interface RawSyncStorageBackend {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
  readonly removeItem: (key: string) => void;
}

export interface MemoryStorageOptions {
  readonly unavailable?: boolean;
}

export const createMemoryStorage = (
  options?: MemoryStorageOptions,
): SyncKeyValueStorage => {
  const store = new Map<string, string>();
  const unavailable = options?.unavailable ?? false;
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
    isUnavailable: () => unavailable,
  };
};

interface InternalSafeStorageState {
  unavailable: boolean;
}

const createBackendResolver = (
  resolveBackend: () => RawSyncStorageBackend | null,
  state: InternalSafeStorageState,
): (() => RawSyncStorageBackend | null) => {
  return () => {
    if (state.unavailable) return null;
    try {
      const backend = resolveBackend();
      if (!backend) {
        state.unavailable = true;
        return null;
      }
      return backend;
    } catch {
      state.unavailable = true;
      return null;
    }
  };
};

export const createSafeSyncStorage = (
  resolveBackend: () => RawSyncStorageBackend | null,
): SyncKeyValueStorage => {
  const fallback = createMemoryStorage({ unavailable: true });
  const state: InternalSafeStorageState = { unavailable: false };
  const getBackend = createBackendResolver(resolveBackend, state);
  return {
    getItem: (key) => {
      const backend = getBackend();
      if (!backend) return fallback.getItem(key);
      try {
        const value = backend.getItem(key);
        if (value === null) {
          fallback.removeItem(key);
        } else {
          fallback.setItem(key, value);
        }
        return value;
      } catch {
        state.unavailable = true;
        return fallback.getItem(key);
      }
    },
    setItem: (key, value) => {
      fallback.setItem(key, value);
      const backend = getBackend();
      if (!backend) return;
      try {
        backend.setItem(key, value);
      } catch {
        state.unavailable = true;
      }
    },
    removeItem: (key) => {
      fallback.removeItem(key);
      const backend = getBackend();
      if (!backend) return;
      try {
        backend.removeItem(key);
      } catch {
        state.unavailable = true;
      }
    },
    isUnavailable: () => {
      if (state.unavailable) return true;
      return getBackend() === null;
    },
  };
};
