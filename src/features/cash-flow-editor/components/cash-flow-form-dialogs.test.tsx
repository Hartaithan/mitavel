import {
  DeleteCashFlowDialog,
  DiscardChangesDialog,
} from "@/features/cash-flow-editor/components/cash-flow-form-dialogs";
import { CashFlowFormStoreProvider } from "@/features/cash-flow-editor/components/cash-flow-form-store-context";
import { createCashFlowFormStore } from "@/features/cash-flow-editor/store/cash-flow-form-store";
import { createInitialCashFlowFormState } from "@/features/cash-flow-editor/utils/cash-flow-form";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as React from "react";

interface MockAlertDialogContext {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

interface MockRootProps {
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly children?: React.ReactNode;
}

interface MockPressProps {
  readonly onPress?: (event: unknown) => void;
  readonly disabled?: boolean;
  readonly children?: React.ReactNode;
}

jest.mock("@/utils/modal-close-scheduler", () =>
  jest.requireActual<typeof import("@/utils/modal-close-scheduler.web")>(
    "@/utils/modal-close-scheduler.web",
  ),
);

jest.mock("@rn-primitives/alert-dialog", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const rn = jest.requireActual<typeof import("react-native")>("react-native");

  const Ctx = react.createContext<MockAlertDialogContext | null>(null);

  const useRootContext = (): MockAlertDialogContext => {
    const value = react.useContext(Ctx);
    if (!value) throw new Error("Missing AlertDialogCtx");
    return value;
  };

  const Root = ({ open = false, onOpenChange, children }: MockRootProps) => (
    <Ctx.Provider
      value={{
        open,
        onOpenChange: (nextOpen) => onOpenChange?.(nextOpen),
      }}
    >
      {children}
    </Ctx.Provider>
  );

  const Portal = ({ children }: { readonly children?: React.ReactNode }) => (
    <>{children}</>
  );
  const Overlay = ({ children }: { readonly children?: React.ReactNode }) => (
    <rn.View>{children}</rn.View>
  );
  const Content = ({ children }: { readonly children?: React.ReactNode }) => (
    <rn.View>{children}</rn.View>
  );

  const DismissButton = ({
    onPress,
    disabled,
    children,
    ...props
  }: MockPressProps) => {
    const { onOpenChange } = useRootContext();
    return (
      <rn.Pressable
        role="button"
        disabled={disabled}
        onPress={(ev: unknown) => {
          if (disabled) return;
          onOpenChange(false);
          onPress?.(ev);
        }}
        {...props}
      >
        {children}
      </rn.Pressable>
    );
  };

  const Trigger = (props: Record<string, unknown>) => (
    <rn.Pressable {...props} />
  );
  const Title = (props: Record<string, unknown>) => (
    <rn.Text role="heading" {...props} />
  );
  const Description = (props: Record<string, unknown>) => (
    <rn.Text {...props} />
  );

  return {
    Root,
    Trigger,
    Portal,
    Overlay,
    Content,
    Action: DismissButton,
    Cancel: DismissButton,
    Title,
    Description,
    useRootContext,
  };
});

jest.mock("@/ui/bottom-sheet-surface", () => {
  const zIndex = jest.requireActual<typeof import("@/constants/z-index")>(
    "@/constants/z-index",
  );
  return {
    BOTTOM_SHEET_SURFACE_CLASS: "bottom-sheet-surface",
    SHEET_BACKDROP_CLASS: "absolute inset-0 bg-black/60",
    SHEET_BACKDROP_ENTERING: {},
    SHEET_BACKDROP_EXITING: {},
    getBottomSheetLayerZIndex: (layer: keyof typeof zIndex.Z_INDEX) =>
      zIndex.Z_INDEX[layer],
    NativeOverlayWindow: ({
      children,
    }: {
      readonly children?: React.ReactNode;
    }) => <>{children}</>,
    NativeSheetContainer: ({
      children,
    }: {
      readonly children?: React.ReactNode;
    }) => <>{children}</>,
  };
});

jest.mock("@/ui/native-only-animated-view", () => ({
  NativeOnlyAnimatedView: ({
    children,
  }: {
    readonly children?: React.ReactNode;
  }) => <>{children}</>,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: React.ReactNode }) => children,
}));

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
}));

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

afterEach(() => {
  jest.restoreAllMocks();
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
