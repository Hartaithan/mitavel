import {
  DeleteCashFlowDialog,
  DiscardChangesDialog,
} from "@/features/cash-flow-editor/components/cash-flow-form-dialogs";
import { CashFlowFormStoreProvider } from "@/features/cash-flow-editor/components/cash-flow-form-store-context";
import { createCashFlowFormStore } from "@/features/cash-flow-editor/store/cash-flow-form-store";
import { createInitialCashFlowFormState } from "@/features/cash-flow-editor/utils/cash-flow-form";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type * as React from "react";

jest.mock("@/utils/modal-close-scheduler", () =>
  jest.requireActual<typeof import("@/utils/modal-close-scheduler.web")>(
    "@/utils/modal-close-scheduler.web",
  ),
);

jest.mock("@rn-primitives/alert-dialog", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createAlertDialogMock(),
);

jest.mock("@/ui/bottom-sheet-surface", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/sheet-modal")>(
      "../../../../tests/mocks/sheet-modal",
    )
    .createBottomSheetSurfaceMock(),
);

interface MockChildrenProps {
  readonly children?: React.ReactNode;
}

jest.mock("@/ui/native-only-animated-view", () => ({
  NativeOnlyAnimatedView: ({ children }: MockChildrenProps) => <>{children}</>,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("@rn-primitives/slot", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createSlotMock(),
);

jest.mock("uniwind", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/uniwind")>(
      "../../../../tests/mocks/uniwind",
    )
    .createUniwindMock(),
);

const sampleRule: CashFlowRule = {
  id: "cf-1",
  name: "Monthly salary top-up",
  direction: "contribution",
  targetInstrumentId: "sav-1",
  amount: 25_000,
  schedule: {
    kind: "recurring",
    cadence: "monthly",
    startDate: "2026-01-01",
  },
};

const createTestStore = (onClose: () => void, rule?: CashFlowRule) =>
  createCashFlowFormStore({
    initialState: createInitialCashFlowFormState({
      calculationAnchorDate: "2026-01-01",
      rule,
    }),
    calculationAnchorDate: "2026-01-01",
    onClose,
  });

describe("CashFlowFormDialogs", () => {
  it("DiscardChangesDialog keeps editing on cancel and schedules confirmDiscard on confirm", async () => {
    let scheduledFrame: FrameRequestCallback | undefined;
    const rafSpy = jest
      .spyOn(globalThis, "requestAnimationFrame")
      .mockImplementation((cb: FrameRequestCallback) => {
        scheduledFrame = cb;
        return 1;
      });

    const onClose = jest.fn();
    const store = createTestStore(onClose, sampleRule);
    store.getState().setActiveDialog("discard");

    await render(
      <CashFlowFormStoreProvider store={store}>
        <DiscardChangesDialog />
      </CashFlowFormStoreProvider>,
    );

    await fireEvent.press(screen.getByText("Keep editing"));
    expect(store.getState().activeDialog).toBe("none");
    expect(onClose).not.toHaveBeenCalled();
    expect(rafSpy).not.toHaveBeenCalled();

    await act(() => {
      store.getState().setActiveDialog("discard");
    });
    await fireEvent.press(screen.getByText("Discard"));

    expect(store.getState().activeDialog).toBe("none");
    expect(onClose).not.toHaveBeenCalled();
    expect(rafSpy).toHaveBeenCalledTimes(1);

    scheduledFrame?.(16);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("DeleteCashFlowDialog cancels cleanly and schedules onConfirmDelete on confirm", async () => {
    let scheduledFrame: FrameRequestCallback | undefined;
    const rafSpy = jest
      .spyOn(globalThis, "requestAnimationFrame")
      .mockImplementation((cb: FrameRequestCallback) => {
        scheduledFrame = cb;
        return 1;
      });

    const onConfirmDelete = jest.fn();
    const store = createTestStore(jest.fn(), sampleRule);
    store.getState().setActiveDialog("delete");

    await render(
      <CashFlowFormStoreProvider store={store}>
        <DeleteCashFlowDialog
          rule={sampleRule}
          onConfirmDelete={onConfirmDelete}
        />
      </CashFlowFormStoreProvider>,
    );

    expect(
      screen.getByText(
        "Are you sure you want to remove Monthly salary top-up from your working draft?",
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText("Cancel"));
    expect(store.getState().activeDialog).toBe("none");
    expect(onConfirmDelete).not.toHaveBeenCalled();
    expect(rafSpy).not.toHaveBeenCalled();

    await act(() => {
      store.getState().setActiveDialog("delete");
    });
    await fireEvent.press(screen.getByText("Delete"));

    expect(store.getState().activeDialog).toBe("none");
    expect(onConfirmDelete).not.toHaveBeenCalled();
    expect(rafSpy).toHaveBeenCalledTimes(1);

    scheduledFrame?.(16);
    expect(onConfirmDelete).toHaveBeenCalledTimes(1);
  });

  it("DeleteCashFlowDialog renders localized fallback name for unnamed rules", async () => {
    const unnamedWithdrawal: CashFlowRule = {
      id: "cf-unnamed",
      direction: "withdrawal",
      targetInstrumentId: "missing-id",
      amount: 500,
      schedule: { kind: "one_off", date: "2026-05-01" },
    };
    const store = createTestStore(jest.fn(), unnamedWithdrawal);
    store.getState().setActiveDialog("delete");

    await render(
      <CashFlowFormStoreProvider store={store}>
        <DeleteCashFlowDialog
          rule={unnamedWithdrawal}
          onConfirmDelete={jest.fn()}
        />
      </CashFlowFormStoreProvider>,
    );

    expect(
      screen.getByText(
        "Are you sure you want to remove Withdrawal from your working draft?",
      ),
    ).toBeTruthy();
  });
});
