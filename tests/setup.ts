import { cleanup } from "@testing-library/react-native";
import { resetAllStores } from "./mocks/zustand";

type MockKvSetValue = string | ((prevValue: string | null) => string);

interface MockKvStorage {
  readonly getItemSync: (key: string) => string | null;
  readonly setItemSync: (key: string, value: MockKvSetValue) => void;
  readonly removeItemSync: (key: string) => boolean;
  readonly clearSync: () => boolean;
  readonly getAllKeysSync: () => string[];
}

const mockKvStoreMap = new Map<string, string>();

const mockKvStorage: MockKvStorage = {
  getItemSync: (key) => mockKvStoreMap.get(key) ?? null,
  setItemSync: (key, value) => {
    if (typeof value === "function") {
      mockKvStoreMap.set(key, value(mockKvStoreMap.get(key) ?? null));
      return;
    }
    mockKvStoreMap.set(key, value);
  },
  removeItemSync: (key) => mockKvStoreMap.delete(key),
  clearSync: () => {
    mockKvStoreMap.clear();
    return true;
  },
  getAllKeysSync: () => Array.from(mockKvStoreMap.keys()),
};

jest.mock("expo-sqlite/kv-store", () => ({
  __esModule: true,
  default: mockKvStorage,
  Storage: mockKvStorage,
  AsyncStorage: mockKvStorage,
}));

jest.mock("zustand", () => {
  const actual = jest.requireActual<typeof import("zustand")>("zustand");
  const mock =
    jest.requireActual<typeof import("./mocks/zustand")>("./mocks/zustand");
  return {
    ...actual,
    create: mock.create,
    createStore: mock.createStore,
  };
});

jest.mock("zustand/vanilla", () => {
  const actual =
    jest.requireActual<typeof import("zustand/vanilla")>("zustand/vanilla");
  const mock =
    jest.requireActual<typeof import("./mocks/zustand")>("./mocks/zustand");
  return {
    ...actual,
    createStore: mock.createStore,
  };
});

afterEach(async () => {
  await cleanup();
  resetAllStores();
  mockKvStoreMap.clear();
  jest.restoreAllMocks();
});
