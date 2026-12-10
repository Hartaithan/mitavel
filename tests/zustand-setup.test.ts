import { create, createStore } from "zustand";
import { useShallow } from "zustand/react/shallow";
import { createStore as createVanillaStore } from "zustand/vanilla";

interface CounterState {
  count: number;
  label: string;
  increment: () => void;
  setLabel: (label: string) => void;
}

const useCurriedCounterStore = create<CounterState>()((set) => ({
  count: 0,
  label: "initial",
  increment: () => {
    set((state) => ({ count: state.count + 1 }));
  },
  setLabel: (label) => {
    set({ label });
  },
}));

const useUncurriedCounterStore = create<CounterState>((set) => ({
  count: 10,
  label: "uncurried",
  increment: () => {
    set((state) => ({ count: state.count + 1 }));
  },
  setLabel: (label) => {
    set({ label });
  },
}));

const vanillaCounterStore = createStore<CounterState>()((set) => ({
  count: 100,
  label: "vanilla",
  increment: () => {
    set((state) => ({ count: state.count + 1 }));
  },
  setLabel: (label) => {
    set({ label });
  },
}));

const directVanillaCounterStore = createVanillaStore<CounterState>()((set) => ({
  count: 200,
  label: "direct-vanilla",
  increment: () => {
    set((state) => ({ count: state.count + 1 }));
  },
  setLabel: (label) => {
    set({ label });
  },
}));

describe("zustand setup and automatic Jest store reset", () => {
  it("mutates curried, uncurried, and vanilla stores via actions and setState", () => {
    useCurriedCounterStore.getState().increment();
    useCurriedCounterStore.getState().setLabel("updated");

    useUncurriedCounterStore.getState().increment();
    vanillaCounterStore.setState({ count: 150, label: "replaced" });
    directVanillaCounterStore.getState().increment();

    expect(useCurriedCounterStore.getState().count).toBe(1);
    expect(useCurriedCounterStore.getState().label).toBe("updated");
    expect(useUncurriedCounterStore.getState().count).toBe(11);
    expect(vanillaCounterStore.getState().count).toBe(150);
    expect(vanillaCounterStore.getState().label).toBe("replaced");
    expect(directVanillaCounterStore.getState().count).toBe(201);
  });

  it("resets all stores back to initial state and preserves working actions", () => {
    expect(useCurriedCounterStore.getState().count).toBe(0);
    expect(useCurriedCounterStore.getState().label).toBe("initial");
    expect(useUncurriedCounterStore.getState().count).toBe(10);
    expect(useUncurriedCounterStore.getState().label).toBe("uncurried");
    expect(vanillaCounterStore.getState().count).toBe(100);
    expect(vanillaCounterStore.getState().label).toBe("vanilla");
    expect(directVanillaCounterStore.getState().count).toBe(200);
    expect(directVanillaCounterStore.getState().label).toBe("direct-vanilla");

    useCurriedCounterStore.getState().increment();
    directVanillaCounterStore.getState().increment();

    expect(useCurriedCounterStore.getState().count).toBe(1);
    expect(directVanillaCounterStore.getState().count).toBe(201);
  });

  it("imports useShallow helper from zustand/react/shallow", () => {
    expect(typeof useShallow).toBe("function");
  });
});
