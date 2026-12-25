import type {
  CashFlowFormStore,
  CashFlowFormStoreActions,
  CashFlowFormStoreApi,
} from "@/features/cash-flow-editor/models/cash-flow-form";
import {
  createContext,
  useContext,
  useState,
  type FC,
  type ReactNode,
} from "react";
import { useStore } from "zustand";

interface CashFlowFormContextValue {
  readonly store: CashFlowFormStoreApi;
  readonly actions: CashFlowFormStoreActions;
}

const CashFlowFormStoreContext = createContext<
  CashFlowFormContextValue | undefined
>(undefined);

const extractCashFlowFormActions = (
  store: CashFlowFormStoreApi,
): CashFlowFormStoreActions => {
  const state = store.getState();
  return {
    setField: state.setField,
    changeDirection: state.changeDirection,
    changeScheduleKind: state.changeScheduleKind,
    changeCadence: state.changeCadence,
    clearEndDate: state.clearEndDate,
    setActiveDialog: state.setActiveDialog,
    requestClose: state.requestClose,
    confirmDiscard: state.confirmDiscard,
    submit: state.submit,
  };
};

interface CashFlowFormStoreProviderProps {
  readonly store: CashFlowFormStoreApi;
  readonly children: ReactNode;
}

export const CashFlowFormStoreProvider: FC<CashFlowFormStoreProviderProps> = ({
  store,
  children,
}) => {
  const [value] = useState<CashFlowFormContextValue>(() => ({
    store,
    actions: extractCashFlowFormActions(store),
  }));
  return (
    <CashFlowFormStoreContext.Provider value={value}>
      {children}
    </CashFlowFormStoreContext.Provider>
  );
};

const useCashFlowFormContextValue = (): CashFlowFormContextValue => {
  const value = useContext(CashFlowFormStoreContext);
  if (value === undefined) {
    throw new Error(
      "CashFlowFormStore hooks must be used within CashFlowFormStoreProvider",
    );
  }
  return value;
};

export const useCashFlowFormStoreApi = (): CashFlowFormStoreApi =>
  useCashFlowFormContextValue().store;

export const useCashFlowFormStore = <T,>(
  selector: (state: CashFlowFormStore) => T,
): T => useStore(useCashFlowFormStoreApi(), selector);

export const useCashFlowFormActions = (): CashFlowFormStoreActions =>
  useCashFlowFormContextValue().actions;
