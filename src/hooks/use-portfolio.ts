import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type {
  CashFlowRule,
  CashFlowRuleId,
} from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import type { PersistenceRecoveryStatus } from "@/store/models/persistence";
import type {
  DraftEntityKind,
  DraftItemStatus,
  InstrumentDraftStatus,
  PortfolioSnapshot,
  PortfolioState,
} from "@/store/models/portfolio";
import { usePortfolioStore } from "@/store/portfolio";
import { useShallow } from "zustand/react/shallow";

export const useWorkingDraft = (): PortfolioSnapshot =>
  usePortfolioStore((state) => state.workingDraft);

export const useSavedBaseline = (): PortfolioSnapshot =>
  usePortfolioStore((state) => state.savedBaseline);

export const useInstruments = (): readonly ProjectionInstrument[] =>
  usePortfolioStore((state) => state.workingDraft.instruments);

export const useInstrumentCount = (): number =>
  usePortfolioStore((state) => state.workingDraft.instruments.length);

export const useCashFlowRules = (): readonly CashFlowRule[] =>
  usePortfolioStore((state) => state.workingDraft.cashFlowRules);

export const useCalculationAnchorDate = (): CalendarDate =>
  usePortfolioStore((state) => state.workingDraft.calculationAnchorDate);

export const useHorizonMonths = (): number =>
  usePortfolioStore((state) => state.workingDraft.horizonMonths);

export const useIsPortfolioDirty = (): boolean =>
  usePortfolioStore((state) => state.isDirty);

type DraftStatusMapKey = "draftStatusById" | "cashFlowDraftStatusById";

const DRAFT_STATUS_MAP_KEYS: Readonly<
  Record<DraftEntityKind, DraftStatusMapKey>
> = {
  instrument: "draftStatusById",
  cash_flow: "cashFlowDraftStatusById",
};

// precomputed write-time status lookup; unknown ids default to unchanged
export const useDraftItemStatus = (
  kind: DraftEntityKind,
  id: string,
): DraftItemStatus =>
  usePortfolioStore(
    (state) => state[DRAFT_STATUS_MAP_KEYS[kind]][id] ?? "unchanged",
  );

export const useInstrumentDraftStatus = (
  instrumentId: InstrumentId,
): InstrumentDraftStatus => useDraftItemStatus("instrument", instrumentId);

export const useCashFlowDraftStatus = (
  ruleId: CashFlowRuleId,
): DraftItemStatus => useDraftItemStatus("cash_flow", ruleId);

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
