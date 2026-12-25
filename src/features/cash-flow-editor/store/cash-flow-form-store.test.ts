import { createCashFlowFormStore } from "@/features/cash-flow-editor/store/cash-flow-form-store";
import { createInitialCashFlowFormState } from "@/features/cash-flow-editor/utils/cash-flow-form";
import type {
  ProjectionInstrument,
  SavingsAccountInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import type { PortfolioSnapshot } from "@/store/models/portfolio";

const ANCHOR_DATE = "2026-10-01";

const DEPOSIT_REPLENISHABLE: TermDepositInstrument = {
  id: "inst-dep-1",
  kind: "term_deposit",
  name: "Bank A Deposit",
  currency: "RUB",
  balance: 500_000,
  annualRate: 0.16,
  startDate: "2026-01-01",
  balanceAnchorDate: ANCHOR_DATE,
  maturityDate: "2027-01-01",
  payoutSchedule: { kind: "last_day_of_month" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: false,
  },
};

const SAVINGS_BOTH: SavingsAccountInstrument = {
  id: "inst-sav-1",
  kind: "savings_account",
  name: "Bank E Savings",
  currency: "RUB",
  balance: 100_000,
  annualRate: 0.14,
  startDate: "2026-01-01",
  balanceAnchorDate: ANCHOR_DATE,
  accrualBasis: "daily_balance",
  payoutSchedule: { kind: "first_day_of_month" },
  interestRouting: { kind: "capitalize" },
  capabilities: {
    replenishable: true,
    partialWithdrawalAllowed: true,
  },
};

const INSTRUMENTS: readonly ProjectionInstrument[] = [
  DEPOSIT_REPLENISHABLE,
  SAVINGS_BOTH,
];

const SNAPSHOT: PortfolioSnapshot = {
  calculationAnchorDate: ANCHOR_DATE,
  horizonMonths: 12,
  instruments: INSTRUMENTS,
  cashFlowRules: [],
};

describe("createCashFlowFormStore", () => {
  it("handles direction changes by clearing incompatible targets and preserving compatible targets", () => {
    const onClose = jest.fn();
    const store = createCashFlowFormStore({
      initialState: createInitialCashFlowFormState({
        calculationAnchorDate: ANCHOR_DATE,
        createId: () => "cf-1",
      }),
      calculationAnchorDate: ANCHOR_DATE,
      onClose,
    });

    store.getState().setField("targetInstrumentId", "inst-dep-1");
    store.getState().changeDirection("withdrawal", INSTRUMENTS);

    expect(store.getState().draft.direction).toBe("withdrawal");
    expect(store.getState().draft.targetInstrumentId).toBe("");
    expect(store.getState().targetClearedOnDirectionChange).toBe(true);

    store.getState().setField("targetInstrumentId", "inst-sav-1");
    expect(store.getState().targetClearedOnDirectionChange).toBe(false);

    store.getState().changeDirection("contribution", INSTRUMENTS);
    expect(store.getState().draft.targetInstrumentId).toBe("inst-sav-1");
    expect(store.getState().targetClearedOnDirectionChange).toBe(false);
  });

  it("preserves inactive schedule fields when toggling scheduleKind and clears relevant errors", () => {
    const onClose = jest.fn();
    const store = createCashFlowFormStore({
      initialState: createInitialCashFlowFormState({
        calculationAnchorDate: ANCHOR_DATE,
        createId: () => "cf-2",
      }),
      calculationAnchorDate: ANCHOR_DATE,
      onClose,
    });

    store.getState().setField("startDate", "2026-10-15");
    store.getState().setField("endDate", "2026-10-01");
    store.getState().setField("dayOfMonth", "99");
    store.getState().submit(SNAPSHOT);
    expect(store.getState().fieldErrors.endDate).toBeDefined();
    expect(store.getState().fieldErrors.dayOfMonth).toBeDefined();

    store.getState().changeCadence("weekly");
    expect(store.getState().fieldErrors.dayOfMonth).toBeUndefined();

    store.getState().clearEndDate();
    expect(store.getState().draft.endDate).toBe("");
    expect(store.getState().fieldErrors.endDate).toBeUndefined();

    store.getState().changeScheduleKind("one_off");
    expect(store.getState().draft.startDate).toBe("2026-10-15");
    expect(store.getState().draft.date).toBe(ANCHOR_DATE);

    store.getState().changeScheduleKind("recurring");
    expect(store.getState().draft.startDate).toBe("2026-10-15");
  });

  it("follows requestClose priority: activeDialog -> discard prompt -> close", () => {
    const onClose = jest.fn();
    const store = createCashFlowFormStore({
      initialState: createInitialCashFlowFormState({
        calculationAnchorDate: ANCHOR_DATE,
        createId: () => "cf-3",
      }),
      calculationAnchorDate: ANCHOR_DATE,
      onClose,
    });

    expect(store.getState().requestClose()).toBe("closed");
    expect(onClose).toHaveBeenCalledTimes(1);

    onClose.mockClear();
    store.getState().setField("amount", "25000");

    expect(store.getState().requestClose()).toBe("prompted_discard");
    expect(store.getState().activeDialog).toBe("discard");
    expect(onClose).not.toHaveBeenCalled();

    expect(store.getState().requestClose()).toBe("dismissed_dialog");
    expect(store.getState().activeDialog).toBe("none");
    expect(onClose).not.toHaveBeenCalled();

    store.getState().setActiveDialog("delete");
    expect(store.getState().requestClose()).toBe("dismissed_dialog");
    expect(store.getState().activeDialog).toBe("none");

    store.getState().confirmDiscard();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("submits valid drafts and clears previous validation errors", () => {
    const store = createCashFlowFormStore({
      initialState: createInitialCashFlowFormState({
        calculationAnchorDate: ANCHOR_DATE,
        createId: () => "cf-4",
      }),
      calculationAnchorDate: ANCHOR_DATE,
      onClose: jest.fn(),
    });

    const failed = store.getState().submit(SNAPSHOT);
    expect(failed.ok).toBe(false);
    expect(store.getState().fieldErrors.amount).toBeDefined();
    expect(store.getState().fieldErrors.targetInstrumentId).toBeDefined();

    store.getState().setField("targetInstrumentId", "inst-dep-1");
    store.getState().setField("amount", "15000");

    const passed = store.getState().submit(SNAPSHOT);
    expect(passed.ok).toBe(true);
    expect(store.getState().fieldErrors).toEqual({});
    expect(store.getState().formErrors).toEqual([]);
  });
});
