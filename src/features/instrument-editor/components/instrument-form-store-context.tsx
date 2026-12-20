import type {
  InstrumentFormStore,
  InstrumentFormStoreActions,
  InstrumentFormStoreApi,
} from "@/features/instrument-editor/models/instrument-form";
import {
  createContext,
  useContext,
  useState,
  type FC,
  type ReactNode,
} from "react";
import { useStore } from "zustand";
import { useShallow } from "zustand/react/shallow";

interface InstrumentFormContextValue {
  readonly store: InstrumentFormStoreApi;
  readonly actions: InstrumentFormStoreActions;
}

const InstrumentFormStoreContext = createContext<
  InstrumentFormContextValue | undefined
>(undefined);

const extractInstrumentFormActions = (
  store: InstrumentFormStoreApi,
): InstrumentFormStoreActions => {
  const state = store.getState();
  return {
    setField: state.setField,
    changeKind: state.changeKind,
    changeStartDate: state.changeStartDate,
    changeAccrualBasis: state.changeAccrualBasis,
    setRulesExpanded: state.setRulesExpanded,
    setActiveDialog: state.setActiveDialog,
    requestClose: state.requestClose,
    confirmDiscard: state.confirmDiscard,
    submit: state.submit,
  };
};

interface InstrumentFormStoreProviderProps {
  readonly store: InstrumentFormStoreApi;
  readonly children: ReactNode;
}

export const InstrumentFormStoreProvider: FC<
  InstrumentFormStoreProviderProps
> = ({ store, children }) => {
  const [value] = useState<InstrumentFormContextValue>(() => ({
    store,
    actions: extractInstrumentFormActions(store),
  }));
  return (
    <InstrumentFormStoreContext.Provider value={value}>
      {children}
    </InstrumentFormStoreContext.Provider>
  );
};

const useInstrumentFormContextValue = (): InstrumentFormContextValue => {
  const value = useContext(InstrumentFormStoreContext);
  if (value === undefined) {
    throw new Error(
      "InstrumentFormStore hooks must be used within InstrumentFormStoreProvider",
    );
  }
  return value;
};

export const useInstrumentFormStoreApi = (): InstrumentFormStoreApi =>
  useInstrumentFormContextValue().store;

export const useInstrumentFormSelector = <T,>(
  selector: (state: InstrumentFormStore) => T,
): T => useStore(useInstrumentFormStoreApi(), selector);

export const useInstrumentFormShallowSelector = <T,>(
  selector: (state: InstrumentFormStore) => T,
): T => useStore(useInstrumentFormStoreApi(), useShallow(selector));

export const useInstrumentFormActions = (): InstrumentFormStoreActions =>
  useInstrumentFormContextValue().actions;
