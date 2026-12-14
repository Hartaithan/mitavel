import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import type { PersistenceRecoveryStatus } from "@/store/models/persistence";
import type {
  PortfolioSnapshot,
  PortfolioState,
} from "@/store/models/portfolio";
import { usePortfolioStore } from "@/store/portfolio";
import { arePortfolioSnapshotsEqual } from "@/store/utils/snapshot-equality";
import { useShallow } from "zustand/react/shallow";

export const useWorkingDraft = (): PortfolioSnapshot =>
  usePortfolioStore((state) => state.workingDraft);

export const useSavedBaseline = (): PortfolioSnapshot =>
  usePortfolioStore((state) => state.savedBaseline);

export const useInstruments = (): readonly ProjectionInstrument[] =>
  usePortfolioStore((state) => state.workingDraft.instruments);

export const useCashFlowRules = (): readonly CashFlowRule[] =>
  usePortfolioStore((state) => state.workingDraft.cashFlowRules);

export const useCalculationAnchorDate = (): CalendarDate =>
  usePortfolioStore((state) => state.workingDraft.calculationAnchorDate);

export const useHorizonMonths = (): number =>
  usePortfolioStore((state) => state.workingDraft.horizonMonths);

// derive dirty flag from structural comparison of working draft and baseline
export const useIsPortfolioDirty = (): boolean =>
  usePortfolioStore(
    (state) =>
      !arePortfolioSnapshotsEqual(state.workingDraft, state.savedBaseline),
  );

export const usePortfolioRecoveryStatus = (): PersistenceRecoveryStatus =>
  usePortfolioStore((state) => state.recoveryStatus);

export const usePortfolioStorageUnavailable = (): boolean =>
  usePortfolioStore((state) => state.storageUnavailable);

export const useClearPortfolioRecoveryStatus = (): (() => void) =>
  usePortfolioStore((state) => state.clearRecoveryStatus);

export type PortfolioActions = Pick<
  PortfolioState,
  | "addInstrument"
  | "updateInstrument"
  | "removeInstrument"
  | "overrideInstrumentBalance"
  | "addCashFlowRule"
  | "updateCashFlowRule"
  | "removeCashFlowRule"
  | "setCalculationAnchorDate"
  | "setHorizonMonths"
  | "replacePortfolio"
  | "resetPortfolio"
>;

export const usePortfolioActions = (): PortfolioActions =>
  usePortfolioStore(
    useShallow((state) => ({
      addInstrument: state.addInstrument,
      updateInstrument: state.updateInstrument,
      removeInstrument: state.removeInstrument,
      overrideInstrumentBalance: state.overrideInstrumentBalance,
      addCashFlowRule: state.addCashFlowRule,
      updateCashFlowRule: state.updateCashFlowRule,
      removeCashFlowRule: state.removeCashFlowRule,
      setCalculationAnchorDate: state.setCalculationAnchorDate,
      setHorizonMonths: state.setHorizonMonths,
      replacePortfolio: state.replacePortfolio,
      resetPortfolio: state.resetPortfolio,
    })),
  );

export type DraftActions = Pick<
  PortfolioState,
  "saveDraftAsBaseline" | "revertDraftToBaseline"
>;

export const useDraftActions = (): DraftActions =>
  usePortfolioStore(
    useShallow((state) => ({
      saveDraftAsBaseline: state.saveDraftAsBaseline,
      revertDraftToBaseline: state.revertDraftToBaseline,
    })),
  );
