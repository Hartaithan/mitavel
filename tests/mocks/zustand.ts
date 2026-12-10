import type * as ZustandTypes from "zustand";
import type * as ZustandVanillaTypes from "zustand/vanilla";

const storeResetFns = new Map<unknown, () => void>();

const registerStoreReset = <T>(store: ZustandTypes.StoreApi<T>): void => {
  if (storeResetFns.has(store.setState)) {
    return;
  }
  const initialState = store.getInitialState();
  storeResetFns.set(store.setState, () => {
    store.setState(initialState, true);
  });
};

const createUncurried = <T>(
  stateCreator: ZustandTypes.StateCreator<T>,
): ZustandTypes.UseBoundStore<ZustandTypes.StoreApi<T>> => {
  const actualZustand = jest.requireActual<typeof ZustandTypes>("zustand");
  const store = actualZustand.create(stateCreator);
  registerStoreReset(store);
  return store;
};

export const create = (<T>(stateCreator?: ZustandTypes.StateCreator<T>) => {
  return typeof stateCreator === "function"
    ? createUncurried(stateCreator)
    : createUncurried;
}) as typeof ZustandTypes.create;

const createStoreUncurried = <T>(
  stateCreator: ZustandVanillaTypes.StateCreator<T>,
): ZustandVanillaTypes.StoreApi<T> => {
  const actualZustandVanilla =
    jest.requireActual<typeof ZustandVanillaTypes>("zustand/vanilla");
  const store = actualZustandVanilla.createStore(stateCreator);
  registerStoreReset(store);
  return store;
};

export const createStore = (<T>(
  stateCreator?: ZustandVanillaTypes.StateCreator<T>,
) => {
  return typeof stateCreator === "function"
    ? createStoreUncurried(stateCreator)
    : createStoreUncurried;
}) as typeof ZustandVanillaTypes.createStore;

export const resetAllStores = (): void => {
  storeResetFns.forEach((resetFn) => {
    resetFn();
  });
};
