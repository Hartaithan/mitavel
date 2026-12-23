import {
  DeleteInstrumentDialog,
  DiscardChangesDialog,
} from "@/features/instrument-editor/components/instrument-form-dialogs";
import { InstrumentFormStoreProvider } from "@/features/instrument-editor/components/instrument-form-store-context";
import { createInstrumentFormStore } from "@/features/instrument-editor/store/instrument-form-store";
import { createInitialInstrumentFormState } from "@/features/instrument-editor/utils/instrument-form";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as React from "react";
import { createTermDeposit } from "../../../../tests/fixtures/instruments";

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

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  AlertTriangle: () => null,
  CheckCircle2: () => null,
  Info: () => null,
}));

const mockWorkingDraft: PortfolioSnapshot = {
  calculationAnchorDate: "2026-01-01",
  horizonMonths: 12,
  instruments: [createTermDeposit({ id: "dep-1", name: "Main Deposit" })],
  cashFlowRules: [],
};

jest.mock("@/hooks/use-portfolio", () => ({
  useWorkingDraft: () => mockWorkingDraft,
}));

const createTestStore = (onClose: () => void) =>
  createInstrumentFormStore({
    initialState: createInitialInstrumentFormState({
      calculationAnchorDate: "2026-01-01",
      displayCurrency: "RUB",
      instrument: mockWorkingDraft.instruments[0],
    }),
    calculationAnchorDate: "2026-01-01",
    onClose,
  });

afterEach(() => {
  jest.restoreAllMocks();
});

describe("InstrumentFormDialogs", () => {
  it("DiscardChangesDialog keeps editing on cancel and schedules confirmDiscard via scheduleAfterDialogClose on confirm", async () => {
    let scheduledFrame: FrameRequestCallback | undefined;
    const rafSpy = jest
      .spyOn(globalThis, "requestAnimationFrame")
      .mockImplementation((cb: FrameRequestCallback) => {
        scheduledFrame = cb;
        return 1;
      });

    const onClose = jest.fn();
    const store = createTestStore(onClose);
    store.getState().setActiveDialog("discard");

    await render(
      <InstrumentFormStoreProvider store={store}>
        <DiscardChangesDialog />
      </InstrumentFormStoreProvider>,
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

  it("DeleteInstrumentDialog cancels cleanly and schedules onConfirmDelete via scheduleAfterDialogClose on confirm", async () => {
    let scheduledFrame: FrameRequestCallback | undefined;
    const rafSpy = jest
      .spyOn(globalThis, "requestAnimationFrame")
      .mockImplementation((cb: FrameRequestCallback) => {
        scheduledFrame = cb;
        return 1;
      });

    const onConfirmDelete = jest.fn();
    const store = createTestStore(jest.fn());
    store.getState().setActiveDialog("delete");

    await render(
      <InstrumentFormStoreProvider store={store}>
        <DeleteInstrumentDialog
          instrument={mockWorkingDraft.instruments[0]}
          onConfirmDelete={onConfirmDelete}
        />
      </InstrumentFormStoreProvider>,
    );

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
});
