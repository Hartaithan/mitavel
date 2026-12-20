import { createInstrumentFormStore } from "@/features/instrument-editor/store/instrument-form-store";
import { createInitialInstrumentFormState } from "@/features/instrument-editor/utils/instrument-form";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { CANONICAL_ANCHOR_DATE } from "../../../../tests/fixtures/canonical-portfolio";
import {
  createSavingsAccount,
  createTermDeposit,
} from "../../../../tests/fixtures/instruments";

const createSnapshot = (
  overrides: Partial<PortfolioSnapshot> = {},
): PortfolioSnapshot => ({
  instruments: [],
  cashFlowRules: [],
  calculationAnchorDate: CANONICAL_ANCHOR_DATE,
  horizonMonths: 18,
  ...overrides,
});

describe("createInstrumentFormStore", () => {
  it("initializes state cleanly and updates fields with dependent resets and config-driven error clearing", () => {
    const savA = createSavingsAccount({
      id: "sav-a",
      name: "Savings A",
      currency: "RUB",
    });
    const savFuture = createSavingsAccount({
      id: "sav-future",
      name: "Future Savings",
      currency: "RUB",
      startDate: "2027-08-01",
      balanceAnchorDate: "2027-08-01",
    });
    const initialState = createInitialInstrumentFormState({
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      displayCurrency: "RUB",
      createId: () => "dep-store-1",
    });
    const onClose = jest.fn();
    const store = createInstrumentFormStore({
      initialState,
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      onClose,
    });

    expect(store.getState().id).toBe("dep-store-1");
    expect(store.getState().isEdit).toBe(false);
    expect(store.getState().initialDraft).toEqual(initialState.draft);
    expect(store.getState().rulesExpanded).toBe(false);
    expect(store.getState().activeDialog).toBe("none");

    // trigger phase-2 cross-validation errors on both routingTargetInstrumentId and maturityTargetInstrumentId
    store.getState().setField("balance", "10000");
    store.getState().setField("annualRate", "10");
    store.getState().setField("interestRoutingKind", "transfer");
    store.getState().setField("routingTargetInstrumentId", "missing-routing");
    store.getState().setField("maturityActionKind", "transfer");
    store.getState().setField("maturityTargetInstrumentId", "sav-future");

    const invalidTargets = store
      .getState()
      .submit(createSnapshot({ instruments: [savA, savFuture] }));
    expect(invalidTargets.ok).toBe(false);
    expect(
      store.getState().fieldErrors.routingTargetInstrumentId,
    ).toBeDefined();
    expect(
      store.getState().fieldErrors.maturityTargetInstrumentId,
    ).toBeDefined();
    expect(store.getState().rulesExpanded).toBe(true);

    // changing currency clears currency, routingTargetInstrumentId, and maturityTargetInstrumentId
    store.getState().setField("currency", "USD");
    expect(
      store.getState().fieldErrors.routingTargetInstrumentId,
    ).toBeUndefined();
    expect(
      store.getState().fieldErrors.maturityTargetInstrumentId,
    ).toBeUndefined();

    // trigger balance + payoutDay + maturityTargetInstrumentId errors
    store.getState().setField("balance", "");
    store.getState().setField("payoutScheduleKind", "day_of_month");
    store.getState().setField("payoutDay", "99");
    store.getState().submit(createSnapshot());
    expect(store.getState().fieldErrors.balance).toBeDefined();
    expect(store.getState().fieldErrors.payoutDay).toBeDefined();

    // changing payoutScheduleKind clears payoutScheduleKind + payoutDay and resets payoutDay, while preserving balance error
    store.getState().setField("payoutScheduleKind", "last_day_of_month");
    expect(store.getState().draft.payoutDay).toBe("");
    expect(store.getState().fieldErrors.payoutDay).toBeUndefined();
    expect(store.getState().fieldErrors.balance).toBeDefined();

    // changing balance clears only balance
    store.getState().setField("balance", "25000");
    expect(store.getState().fieldErrors.balance).toBeUndefined();
  });

  it("clears errors on changeKind, changeStartDate, and changeAccrualBasis according to config", () => {
    const dep = createTermDeposit({
      id: "dep-1",
      currency: "RUB",
      startDate: "2026-08-01",
      balanceAnchorDate: "2026-10-01",
      maturityDate: "2027-01-15",
      capabilities: { replenishable: true, partialWithdrawalAllowed: false },
      interestRouting: { kind: "withdraw" },
      maturityAction: { kind: "withdraw" },
    });
    const dependentDep = createTermDeposit({
      id: "dep-dependent",
      name: "Dependent",
      currency: "RUB",
      interestRouting: { kind: "transfer", targetInstrumentId: "dep-1" },
      maturityDate: "2027-02-01",
    });

    const store = createInstrumentFormStore({
      initialState: createInitialInstrumentFormState({
        calculationAnchorDate: CANONICAL_ANCHOR_DATE,
        instrument: dep,
      }),
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      onClose: jest.fn(),
    });

    // trigger startDate, balanceAnchorDate, maturityDate, and formErrors
    store.getState().setField("balanceAnchorDate", "2026-07-01");
    store.getState().setField("maturityDate", "2026-07-15");
    store.getState().submit(createSnapshot());
    expect(store.getState().fieldErrors.balanceAnchorDate).toBeDefined();
    expect(store.getState().fieldErrors.maturityDate).toBeDefined();

    store.getState().changeStartDate("2026-09-01");
    expect(store.getState().fieldErrors.balanceAnchorDate).toBeUndefined();
    expect(store.getState().fieldErrors.maturityDate).toBeUndefined();

    // restore valid anchor date, then trigger formErrors via currency change breaking dependentDep
    store.getState().setField("balanceAnchorDate", "2026-10-01");
    store.getState().setField("currency", "USD");
    const depResult = store
      .getState()
      .submit(createSnapshot({ instruments: [dep, dependentDep] }));
    expect(depResult.ok).toBe(false);
    expect(store.getState().formErrors.length).toBeGreaterThan(0);

    // same-kind changeKind is a no-op and preserves formErrors
    store.getState().changeKind("term_deposit");
    expect(store.getState().formErrors.length).toBeGreaterThan(0);

    // switching kind clears fieldErrors and formErrors
    store.getState().changeKind("savings_account");
    expect(store.getState().draft.kind).toBe("savings_account");
    expect(store.getState().fieldErrors).toEqual({});
    expect(store.getState().formErrors).toEqual([]);

    // trigger payoutScheduleKind & payoutDay errors on savings, then fix via changeAccrualBasis
    store.getState().setField("payoutScheduleKind", "day_of_month");
    store.getState().setField("payoutDay", "45");
    store.getState().submit(createSnapshot());
    expect(store.getState().fieldErrors.payoutDay).toBeDefined();

    store.getState().changeAccrualBasis("min_monthly_balance");
    expect(store.getState().draft.accrualBasis).toBe("min_monthly_balance");
    expect(store.getState().draft.payoutScheduleKind).toBe(
      "first_day_of_month",
    );
    expect(store.getState().fieldErrors.payoutDay).toBeUndefined();
    expect(store.getState().fieldErrors.payoutScheduleKind).toBeUndefined();
  });

  it("skips set() on no-op changeKind and rejected setField without notifying subscribers or clearing errors", () => {
    const sav = createSavingsAccount({ id: "sav-noop", currency: "RUB" });
    const dependentDep = createTermDeposit({
      id: "dep-noop-dependent",
      name: "Dependent",
      currency: "RUB",
      interestRouting: { kind: "transfer", targetInstrumentId: "sav-noop" },
    });
    const store = createInstrumentFormStore({
      initialState: createInitialInstrumentFormState({
        calculationAnchorDate: CANONICAL_ANCHOR_DATE,
        instrument: sav,
      }),
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      onClose: jest.fn(),
    });

    store.getState().setField("balance", "");
    store.getState().submit(createSnapshot());
    expect(store.getState().fieldErrors.balance).toBeDefined();

    const listener = jest.fn();
    const unsubscribe = store.subscribe(listener);

    store.getState().changeKind("savings_account");
    store.getState().setField("maturityDate", "2028-01-01");
    store.getState().setField("payoutScheduleKind", "at_maturity");

    expect(listener).not.toHaveBeenCalled();
    expect(store.getState().fieldErrors.balance).toBeDefined();

    unsubscribe();

    store.getState().setField("balance", "50000");
    store.getState().setField("currency", "USD");
    store
      .getState()
      .submit(createSnapshot({ instruments: [sav, dependentDep] }));
    expect(store.getState().formErrors.length).toBeGreaterThan(0);

    const formErrorListener = jest.fn();
    const unsubscribeFormError = store.subscribe(formErrorListener);

    store.getState().changeKind("savings_account");
    store.getState().setField("maturityDate", "2028-01-01");
    store.getState().setField("payoutScheduleKind", "at_maturity");

    expect(formErrorListener).not.toHaveBeenCalled();
    expect(store.getState().formErrors.length).toBeGreaterThan(0);
    unsubscribeFormError();
  });

  it("enforces requestClose priority (delete > discard > dirty > clean onClose) and confirmDiscard", () => {
    const onClose = jest.fn();
    const initialState = createInitialInstrumentFormState({
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      createId: () => "dep-close",
    });
    const store = createInstrumentFormStore({
      initialState,
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      onClose,
    });

    // clean draft closes immediately
    expect(store.getState().requestClose()).toBe("closed");
    expect(onClose).toHaveBeenCalledTimes(1);

    // dirty draft via name edit prompts discard
    store.getState().setField("name", "Edited");
    expect(store.getState().requestClose()).toBe("prompted_discard");
    expect(store.getState().activeDialog).toBe("discard");
    expect(onClose).toHaveBeenCalledTimes(1);

    // requestClose while discard dialog is open dismisses the dialog instead of closing
    expect(store.getState().requestClose()).toBe("dismissed_dialog");
    expect(store.getState().activeDialog).toBe("none");
    expect(onClose).toHaveBeenCalledTimes(1);

    // requestClose while delete dialog is open dismisses delete dialog first (even when dirty)
    store.getState().setActiveDialog("delete");
    expect(store.getState().requestClose()).toBe("dismissed_dialog");
    expect(store.getState().activeDialog).toBe("none");
    expect(onClose).toHaveBeenCalledTimes(1);

    // confirmDiscard resets activeDialog and calls onClose
    expect(store.getState().requestClose()).toBe("prompted_discard");
    expect(store.getState().activeDialog).toBe("discard");
    store.getState().confirmDiscard();
    expect(store.getState().activeDialog).toBe("none");
    expect(onClose).toHaveBeenCalledTimes(2);

    // normalized-equal draft (kind round-trip + hidden branch edits) closes cleanly
    const cleanRoundTripStore = createInstrumentFormStore({
      initialState,
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      onClose,
    });
    cleanRoundTripStore.getState().changeKind("savings_account");
    cleanRoundTripStore.getState().changeKind("term_deposit");
    expect(cleanRoundTripStore.getState().requestClose()).toBe("closed");
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("auto-expands rulesExpanded only on Layer-2 validation errors and clears errors on valid submit", () => {
    const store = createInstrumentFormStore({
      initialState: createInitialInstrumentFormState({
        calculationAnchorDate: CANONICAL_ANCHOR_DATE,
        createId: () => "dep-submit",
      }),
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      onClose: jest.fn(),
    });

    // Layer-1-only errors keep rulesExpanded false
    const layerOneFail = store.getState().submit(createSnapshot());
    expect(layerOneFail.ok).toBe(false);
    expect(store.getState().fieldErrors.balance).toBeDefined();
    expect(store.getState().fieldErrors.annualRate).toBeDefined();
    expect(store.getState().rulesExpanded).toBe(false);

    // Layer-2 error auto-expands rulesExpanded
    store.getState().setField("balance", "50000");
    store.getState().setField("annualRate", "12");
    store.getState().setField("payoutScheduleKind", "day_of_month");
    store.getState().setField("payoutDay", "0");
    const layerTwoFail = store.getState().submit(createSnapshot());
    expect(layerTwoFail.ok).toBe(false);
    expect(store.getState().fieldErrors.payoutDay).toBeDefined();
    expect(store.getState().rulesExpanded).toBe(true);

    // fix Layer-2 error and submit validly
    store.getState().setField("payoutDay", "15");
    const success = store.getState().submit(createSnapshot());
    expect(success.ok).toBe(true);
    expect(store.getState().fieldErrors).toEqual({});
    expect(store.getState().formErrors).toEqual([]);
  });
});
