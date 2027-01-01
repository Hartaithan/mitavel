import {
  useCalculationAnchorDate,
  useCashFlowDraftStatus,
  useCashFlowRules,
  useClearPortfolioRecoveryStatus,
  useDraftActions,
  useHorizonMonths,
  useInstrumentCount,
  useInstrumentDraftStatus,
  useInstruments,
  useIsPortfolioDirty,
  usePortfolioActions,
  usePortfolioRecoveryStatus,
  usePortfolioStorageUnavailable,
  useSavedBaseline,
  useWorkingDraft,
} from "@/hooks/use-portfolio";
import {
  DEFAULT_HORIZON_MONTHS,
  RECOVERY_STATUS_NONE,
} from "@/store/constants/persistence";
import type { PersistenceRecoveryStatus } from "@/store/models/persistence";
import {
  flushPortfolioPersistence,
  usePortfolioStore,
} from "@/store/portfolio";
import { act } from "@testing-library/react-native";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../tests/fixtures/instruments";
import { renderHookWithCount } from "../../tests/utils/render-hook";

describe("usePortfolio hooks", () => {
  it("exposes initial state slices, clean dirty flag, and action bundles", async () => {
    const workingDraft = await renderHookWithCount(useWorkingDraft);
    const savedBaseline = await renderHookWithCount(useSavedBaseline);
    const instruments = await renderHookWithCount(useInstruments);
    const cashFlowRules = await renderHookWithCount(useCashFlowRules);
    const anchorDate = await renderHookWithCount(useCalculationAnchorDate);
    const horizonMonths = await renderHookWithCount(useHorizonMonths);
    const isDirty = await renderHookWithCount(useIsPortfolioDirty);
    const recoveryStatus = await renderHookWithCount(
      usePortfolioRecoveryStatus,
    );
    const storageUnavailable = await renderHookWithCount(
      usePortfolioStorageUnavailable,
    );
    const portfolioActions = await renderHookWithCount(usePortfolioActions);
    const draftActions = await renderHookWithCount(useDraftActions);

    expect(workingDraft.getValue()).toBe(
      usePortfolioStore.getState().workingDraft,
    );
    expect(savedBaseline.getValue()).toBe(
      usePortfolioStore.getState().savedBaseline,
    );
    expect(instruments.getValue()).toEqual([]);
    expect(cashFlowRules.getValue()).toEqual([]);
    expect(anchorDate.getValue()).toBe(
      usePortfolioStore.getState().workingDraft.calculationAnchorDate,
    );
    expect(horizonMonths.getValue()).toBe(DEFAULT_HORIZON_MONTHS);
    expect(isDirty.getValue()).toBe(false);
    expect(recoveryStatus.getValue()).toEqual(RECOVERY_STATUS_NONE);
    expect(storageUnavailable.getValue()).toBe(false);

    expect(Object.keys(portfolioActions.getValue()).sort()).toEqual([
      "addCashFlowRule",
      "addInstrument",
      "overrideInstrumentBalance",
      "removeCashFlowRule",
      "removeInstrument",
      "replacePortfolio",
      "resetPortfolio",
      "setCalculationAnchorDate",
      "setHorizonMonths",
      "updateCashFlowRule",
      "updateInstrument",
    ]);
    expect(Object.keys(draftActions.getValue()).sort()).toEqual([
      "revertDraftToBaseline",
      "saveDraftAsBaseline",
    ]);
  });

  it("isolates granular selectors and keeps useShallow action bundles stable across draft edits", async () => {
    const workingDraft = await renderHookWithCount(useWorkingDraft);
    const savedBaseline = await renderHookWithCount(useSavedBaseline);
    const instruments = await renderHookWithCount(useInstruments);
    const cashFlowRules = await renderHookWithCount(useCashFlowRules);
    const anchorDate = await renderHookWithCount(useCalculationAnchorDate);
    const horizonMonths = await renderHookWithCount(useHorizonMonths);
    const isDirty = await renderHookWithCount(useIsPortfolioDirty);
    const portfolioActions = await renderHookWithCount(usePortfolioActions);
    const draftActions = await renderHookWithCount(useDraftActions);

    const initialPortfolioActions = portfolioActions.getValue();
    const initialDraftActions = draftActions.getValue();
    const today = anchorDate.getValue();

    const deposit = createTermDeposit({
      id: "dep-1",
      startDate: today,
      balanceAnchorDate: today,
      maturityDate: "2028-01-01",
    });

    await act(() => {
      portfolioActions.getValue().addInstrument(deposit);
    });

    expect(instruments.getValue()).toEqual([deposit]);
    expect(instruments.getRenderCount()).toBe(2);
    expect(workingDraft.getRenderCount()).toBe(2);
    expect(isDirty.getValue()).toBe(true);
    expect(isDirty.getRenderCount()).toBe(2);

    expect(savedBaseline.getRenderCount()).toBe(1);
    expect(cashFlowRules.getRenderCount()).toBe(1);
    expect(anchorDate.getRenderCount()).toBe(1);
    expect(horizonMonths.getRenderCount()).toBe(1);
    expect(portfolioActions.getRenderCount()).toBe(1);
    expect(draftActions.getRenderCount()).toBe(1);
    expect(portfolioActions.getValue()).toBe(initialPortfolioActions);
    expect(draftActions.getValue()).toBe(initialDraftActions);

    await act(() => {
      portfolioActions.getValue().setHorizonMonths(36);
    });

    expect(horizonMonths.getValue()).toBe(36);
    expect(horizonMonths.getRenderCount()).toBe(2);
    expect(instruments.getRenderCount()).toBe(2);
    expect(cashFlowRules.getRenderCount()).toBe(1);
    expect(isDirty.getRenderCount()).toBe(2);

    await act(() => {
      draftActions.getValue().saveDraftAsBaseline();
    });

    expect(savedBaseline.getValue()).toBe(workingDraft.getValue());
    expect(savedBaseline.getRenderCount()).toBe(2);
    expect(isDirty.getValue()).toBe(false);
    expect(isDirty.getRenderCount()).toBe(3);

    const savings = createSavingsAccount({
      id: "sav-1",
      startDate: today,
      balanceAnchorDate: today,
    });
    await act(() => {
      portfolioActions.getValue().addInstrument(savings);
      portfolioActions.getValue().addCashFlowRule({
        id: "rule-1",
        direction: "contribution",
        targetInstrumentId: "sav-1",
        amount: 5_000,
        schedule: { kind: "one_off", date: today },
      });
    });

    expect(isDirty.getValue()).toBe(true);
    expect(cashFlowRules.getValue()).toHaveLength(1);

    await act(() => {
      draftActions.getValue().revertDraftToBaseline();
    });

    expect(isDirty.getValue()).toBe(false);
    expect(instruments.getValue()).toEqual([deposit]);
    expect(cashFlowRules.getValue()).toEqual([]);
  });

  it("reacts to recoveryStatus and storageUnavailable and clears recoveryStatus", async () => {
    const recoveryStatus = await renderHookWithCount(
      usePortfolioRecoveryStatus,
    );
    const storageUnavailable = await renderHookWithCount(
      usePortfolioStorageUnavailable,
    );
    const clearRecoveryStatus = await renderHookWithCount(
      useClearPortfolioRecoveryStatus,
    );
    const workingDraft = await renderHookWithCount(useWorkingDraft);

    const recovered: PersistenceRecoveryStatus = {
      kind: "recovered",
      reason: "corrupt_json",
      backupCreated: true,
    };

    await act(() => {
      usePortfolioStore.setState({
        recoveryStatus: recovered,
        storageUnavailable: true,
      });
    });

    expect(recoveryStatus.getValue()).toEqual(recovered);
    expect(recoveryStatus.getRenderCount()).toBe(2);
    expect(storageUnavailable.getValue()).toBe(true);
    expect(storageUnavailable.getRenderCount()).toBe(2);
    expect(workingDraft.getRenderCount()).toBe(1);

    await act(() => {
      clearRecoveryStatus.getValue()();
    });

    expect(recoveryStatus.getValue()).toEqual(RECOVERY_STATUS_NONE);
    expect(recoveryStatus.getRenderCount()).toBe(3);
    expect(storageUnavailable.getValue()).toBe(true);
    expect(storageUnavailable.getRenderCount()).toBe(2);
  });

  it("tracks per-instrument draft status via useInstrumentDraftStatus", async () => {
    const today =
      usePortfolioStore.getState().workingDraft.calculationAnchorDate;
    const depositStatus = await renderHookWithCount(() =>
      useInstrumentDraftStatus("dep-1"),
    );
    const missingStatus = await renderHookWithCount(() =>
      useInstrumentDraftStatus("missing-id"),
    );
    const portfolioActions = await renderHookWithCount(usePortfolioActions);
    const draftActions = await renderHookWithCount(useDraftActions);

    expect(depositStatus.getValue()).toBe("unchanged");
    expect(missingStatus.getValue()).toBe("unchanged");

    const deposit = createTermDeposit({
      id: "dep-1",
      startDate: today,
      balanceAnchorDate: today,
      maturityDate: "2028-01-01",
    });

    await act(() => {
      portfolioActions.getValue().addInstrument(deposit);
    });
    expect(depositStatus.getValue()).toBe("new");
    expect(missingStatus.getValue()).toBe("unchanged");
    expect(missingStatus.getRenderCount()).toBe(1);

    await act(() => {
      draftActions.getValue().saveDraftAsBaseline();
    });
    expect(depositStatus.getValue()).toBe("unchanged");

    await act(() => {
      portfolioActions
        .getValue()
        .overrideInstrumentBalance("dep-1", 300_000, today);
    });
    expect(depositStatus.getValue()).toBe("edited");

    flushPortfolioPersistence();
  });

  it("tracks per-cash-flow draft status via useCashFlowDraftStatus", async () => {
    const today =
      usePortfolioStore.getState().workingDraft.calculationAnchorDate;
    const ruleStatus = await renderHookWithCount(() =>
      useCashFlowDraftStatus("rule-1"),
    );
    const missingStatus = await renderHookWithCount(() =>
      useCashFlowDraftStatus("missing-rule"),
    );
    const portfolioActions = await renderHookWithCount(usePortfolioActions);
    const draftActions = await renderHookWithCount(useDraftActions);

    expect(ruleStatus.getValue()).toBe("unchanged");
    expect(missingStatus.getValue()).toBe("unchanged");

    const savings = createSavingsAccount({
      id: "sav-1",
      startDate: today,
      balanceAnchorDate: today,
    });
    const rule = {
      id: "rule-1",
      direction: "contribution" as const,
      targetInstrumentId: "sav-1",
      amount: 10_000,
      schedule: { kind: "one_off" as const, date: today },
    };

    await act(() => {
      portfolioActions.getValue().addInstrument(savings);
      portfolioActions.getValue().addCashFlowRule(rule);
    });
    expect(ruleStatus.getValue()).toBe("new");
    expect(missingStatus.getValue()).toBe("unchanged");
    expect(missingStatus.getRenderCount()).toBe(1);

    await act(() => {
      draftActions.getValue().saveDraftAsBaseline();
    });
    expect(ruleStatus.getValue()).toBe("unchanged");

    await act(() => {
      portfolioActions
        .getValue()
        .updateCashFlowRule({ ...rule, amount: 20_000 });
    });
    expect(ruleStatus.getValue()).toBe("edited");

    await act(() => {
      draftActions.getValue().revertDraftToBaseline();
    });
    expect(ruleStatus.getValue()).toBe("unchanged");

    flushPortfolioPersistence();
  });

  it("tracks primitive instrument count without re-rendering on non-count edits", async () => {
    const today =
      usePortfolioStore.getState().workingDraft.calculationAnchorDate;
    const count = await renderHookWithCount(useInstrumentCount);
    const portfolioActions = await renderHookWithCount(usePortfolioActions);

    expect(count.getValue()).toBe(0);
    expect(count.getRenderCount()).toBe(1);

    const deposit = createTermDeposit({
      id: "dep-1",
      startDate: today,
      balanceAnchorDate: today,
      maturityDate: "2028-01-01",
    });

    await act(() => {
      portfolioActions.getValue().addInstrument(deposit);
    });
    expect(count.getValue()).toBe(1);
    expect(count.getRenderCount()).toBe(2);

    await act(() => {
      portfolioActions
        .getValue()
        .overrideInstrumentBalance("dep-1", 400_000, today);
      portfolioActions.getValue().setHorizonMonths(36);
    });
    expect(count.getValue()).toBe(1);
    expect(count.getRenderCount()).toBe(2);

    await act(() => {
      portfolioActions.getValue().removeInstrument("dep-1");
    });
    expect(count.getValue()).toBe(0);
    expect(count.getRenderCount()).toBe(3);

    flushPortfolioPersistence();
  });
});
