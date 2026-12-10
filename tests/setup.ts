import { resetAllStores } from "./mocks/zustand";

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

afterEach(() => {
  resetAllStores();
  jest.restoreAllMocks();
});
