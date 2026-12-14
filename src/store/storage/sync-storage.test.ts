import { createMemoryStorage } from "@/store/storage/sync-storage-core";
import {
  createNativeSyncStorage,
  syncStorage as defaultNativeSyncStorage,
  type NativeKvStoreBackend,
} from "@/store/storage/sync-storage.native";
import {
  createWebSyncStorage,
  type WebStorageBackend,
} from "@/store/storage/sync-storage.web";
import { Storage } from "expo-sqlite/kv-store";

interface MutableBackingMap {
  readonly data: Map<string, string>;
}

const createBackingMap = (): MutableBackingMap => ({
  data: new Map<string, string>(),
});

const createHealthyNativeBackend = (
  backing: MutableBackingMap,
): NativeKvStoreBackend => ({
  getItemSync: (key) => backing.data.get(key) ?? null,
  setItemSync: (key, value) => {
    backing.data.set(key, value);
  },
  removeItemSync: (key) => {
    backing.data.delete(key);
  },
});

const createHealthyWebBackend = (
  backing: MutableBackingMap,
): WebStorageBackend => ({
  getItem: (key) => backing.data.get(key) ?? null,
  setItem: (key, value) => {
    backing.data.set(key, value);
  },
  removeItem: (key) => {
    backing.data.delete(key);
  },
});

describe("createMemoryStorage", () => {
  it("performs synchronous set, get, and remove operations", () => {
    const storage = createMemoryStorage();

    expect(storage.getItem("missing")).toBeNull();
    expect(storage.isUnavailable()).toBe(false);

    storage.setItem("portfolio", '{"version":1}');
    expect(storage.getItem("portfolio")).toBe('{"version":1}');

    storage.removeItem("portfolio");
    expect(storage.getItem("portfolio")).toBeNull();
  });

  it("reports unavailable when configured with unavailable option", () => {
    const unavailableStorage = createMemoryStorage({ unavailable: true });

    expect(unavailableStorage.isUnavailable()).toBe(true);
    unavailableStorage.setItem("draft", "value");
    expect(unavailableStorage.getItem("draft")).toBe("value");
  });
});

describe("default native syncStorage with expo-sqlite mock", () => {
  it("performs synchronous round-trip and reports available", () => {
    expect(defaultNativeSyncStorage.isUnavailable()).toBe(false);
    expect(defaultNativeSyncStorage.getItem("isolation-key")).toBeNull();

    defaultNativeSyncStorage.setItem("isolation-key", "persisted-value");
    expect(defaultNativeSyncStorage.getItem("isolation-key")).toBe(
      "persisted-value",
    );
    expect(Storage.getItemSync("isolation-key")).toBe("persisted-value");

    defaultNativeSyncStorage.removeItem("isolation-key");
    expect(defaultNativeSyncStorage.getItem("isolation-key")).toBeNull();
  });

  it("isolates mock kv-store state between tests", () => {
    defaultNativeSyncStorage.setItem("leak-check", "first-test");
    expect(defaultNativeSyncStorage.getItem("leak-check")).toBe("first-test");
  });

  it("does not see keys written in the previous test", () => {
    expect(defaultNativeSyncStorage.getItem("leak-check")).toBeNull();
    expect(Storage.getItemSync("leak-check")).toBeNull();
  });
});

describe("createNativeSyncStorage", () => {
  it("supports synchronous read, write, and remove on a healthy backend", () => {
    const backing = createBackingMap();
    const storage = createNativeSyncStorage(() =>
      createHealthyNativeBackend(backing),
    );

    expect(storage.isUnavailable()).toBe(false);
    storage.setItem("key", "value-1");
    expect(storage.getItem("key")).toBe("value-1");
    expect(backing.data.get("key")).toBe("value-1");

    storage.removeItem("key");
    expect(storage.getItem("key")).toBeNull();
    expect(backing.data.has("key")).toBe(false);
  });

  it("degrades to memory when getItemSync throws", () => {
    const backing = createBackingMap();
    const backend: NativeKvStoreBackend = {
      getItemSync: () => {
        throw new Error("sqlite read failure");
      },
      setItemSync: (key, value) => {
        backing.data.set(key, value);
      },
      removeItemSync: (key) => {
        backing.data.delete(key);
      },
    };
    const storage = createNativeSyncStorage(() => backend);

    storage.setItem("saved", "initial");
    expect(storage.getItem("saved")).toBe("initial");
    expect(storage.isUnavailable()).toBe(true);

    storage.setItem("next", "after-failure");
    expect(storage.getItem("next")).toBe("after-failure");

    storage.removeItem("saved");
    expect(storage.getItem("saved")).toBeNull();
  });

  it("degrades to memory when setItemSync throws", () => {
    const backing = createBackingMap();
    const backend: NativeKvStoreBackend = {
      getItemSync: (key) => backing.data.get(key) ?? null,
      setItemSync: () => {
        throw new Error("sqlite write failure");
      },
      removeItemSync: (key) => {
        backing.data.delete(key);
      },
    };
    const storage = createNativeSyncStorage(() => backend);

    storage.setItem("draft", "in-memory-fallback");
    expect(storage.isUnavailable()).toBe(true);
    expect(storage.getItem("draft")).toBe("in-memory-fallback");

    storage.setItem("second", "still-works");
    expect(storage.getItem("second")).toBe("still-works");

    storage.removeItem("draft");
    expect(storage.getItem("draft")).toBeNull();
  });

  it("degrades to memory when removeItemSync throws", () => {
    const backing = createBackingMap();
    const backend: NativeKvStoreBackend = {
      getItemSync: (key) => backing.data.get(key) ?? null,
      setItemSync: (key, value) => {
        backing.data.set(key, value);
      },
      removeItemSync: () => {
        throw new Error("sqlite remove failure");
      },
    };
    const storage = createNativeSyncStorage(() => backend);

    storage.setItem("keep", "kept-value");
    storage.setItem("drop", "dropped-value");
    expect(storage.getItem("keep")).toBe("kept-value");

    storage.removeItem("drop");
    expect(storage.isUnavailable()).toBe(true);
    expect(storage.getItem("drop")).toBeNull();
    expect(storage.getItem("keep")).toBe("kept-value");

    storage.setItem("added", "after-remove-error");
    expect(storage.getItem("added")).toBe("after-remove-error");
  });

  it("degrades to memory when native resolver throws or returns null", () => {
    const throwingStorage = createNativeSyncStorage(() => {
      throw new Error("native store init failed");
    });

    expect(throwingStorage.isUnavailable()).toBe(true);
    throwingStorage.setItem("k1", "v1");
    expect(throwingStorage.getItem("k1")).toBe("v1");
    throwingStorage.removeItem("k1");
    expect(throwingStorage.getItem("k1")).toBeNull();

    const nullStorage = createNativeSyncStorage(() => null);

    expect(nullStorage.isUnavailable()).toBe(true);
    nullStorage.setItem("k2", "v2");
    expect(nullStorage.getItem("k2")).toBe("v2");
  });
});

describe("createWebSyncStorage", () => {
  it("performs synchronous round-trip on a healthy localStorage-like backend", () => {
    const backing = createBackingMap();
    const storage = createWebSyncStorage(() =>
      createHealthyWebBackend(backing),
    );

    expect(storage.isUnavailable()).toBe(false);
    storage.setItem("portfolio", "web-data");
    expect(storage.getItem("portfolio")).toBe("web-data");
    expect(backing.data.get("portfolio")).toBe("web-data");

    storage.removeItem("portfolio");
    expect(storage.getItem("portfolio")).toBeNull();
    expect(backing.data.has("portfolio")).toBe(false);
  });

  it("degrades safely when localStorage is null or throws SecurityError on access", () => {
    const nullStorage = createWebSyncStorage(() => null);
    expect(nullStorage.isUnavailable()).toBe(true);
    nullStorage.setItem("a", "1");
    expect(nullStorage.getItem("a")).toBe("1");

    const securityErrorStorage = createWebSyncStorage(() => {
      const error = new Error("Access is denied for this document.");
      error.name = "SecurityError";
      throw error;
    });
    expect(securityErrorStorage.isUnavailable()).toBe(true);
    securityErrorStorage.setItem("b", "2");
    expect(securityErrorStorage.getItem("b")).toBe("2");
    securityErrorStorage.removeItem("b");
    expect(securityErrorStorage.getItem("b")).toBeNull();
  });

  it("degrades safely when default window.localStorage getter throws SecurityError", () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "window",
    );
    const fakeWindow = {} as Window & typeof globalThis;
    Object.defineProperty(fakeWindow, "localStorage", {
      configurable: true,
      get: () => {
        const error = new Error("Storage disabled");
        error.name = "SecurityError";
        throw error;
      },
    });
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      writable: true,
      value: fakeWindow,
    });

    try {
      const storage = createWebSyncStorage();
      expect(storage.isUnavailable()).toBe(true);
      storage.setItem("safe", "memory");
      expect(storage.getItem("safe")).toBe("memory");
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(globalThis, "window", originalDescriptor);
      } else {
        Reflect.deleteProperty(globalThis, "window");
      }
    }
  });

  it("degrades to memory on QuotaExceededError during setItem", () => {
    const backing = createBackingMap();
    const quotaBackend: WebStorageBackend = {
      getItem: (key) => backing.data.get(key) ?? null,
      setItem: (key, value) => {
        if (key === "overflow") {
          const error = new Error("Quota exceeded");
          error.name = "QuotaExceededError";
          throw error;
        }
        backing.data.set(key, value);
      },
      removeItem: (key) => {
        backing.data.delete(key);
      },
    };
    const quotaStorage = createWebSyncStorage(() => quotaBackend);

    quotaStorage.setItem("existing", "persisted");
    expect(quotaStorage.getItem("existing")).toBe("persisted");

    quotaStorage.setItem("overflow", "large-payload");
    expect(quotaStorage.isUnavailable()).toBe(true);
    expect(quotaStorage.getItem("overflow")).toBe("large-payload");
    expect(quotaStorage.getItem("existing")).toBe("persisted");
  });

  it("degrades to memory when web getItem throws", () => {
    const readErrorStorage = createWebSyncStorage(() => ({
      getItem: () => {
        throw new Error("read error");
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    }));

    readErrorStorage.setItem("cached", "val");
    expect(readErrorStorage.getItem("cached")).toBe("val");
    expect(readErrorStorage.isUnavailable()).toBe(true);
  });

  it("degrades to memory when web removeItem throws", () => {
    const removeErrorStorage = createWebSyncStorage(() => ({
      getItem: () => null,
      setItem: () => undefined,
      removeItem: () => {
        throw new Error("remove error");
      },
    }));

    removeErrorStorage.setItem("temp", "val");
    removeErrorStorage.removeItem("temp");
    expect(removeErrorStorage.isUnavailable()).toBe(true);
    expect(removeErrorStorage.getItem("temp")).toBeNull();
  });
});
