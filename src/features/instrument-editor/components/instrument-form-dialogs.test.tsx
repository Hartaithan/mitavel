import {
  DeleteInstrumentDialog,
  DiscardChangesDialog,
} from "@/features/instrument-editor/components/instrument-form-dialogs";
import { InstrumentFormStoreProvider } from "@/features/instrument-editor/components/instrument-form-store-context";
import { createInstrumentFormStore } from "@/features/instrument-editor/store/instrument-form-store";
import { createInitialInstrumentFormState } from "@/features/instrument-editor/utils/instrument-form";
import { formatCashFlowDisplayName } from "@/features/portfolio/utils/cash-flow-display";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import { getI18n } from "@/i18n/i18n";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type * as React from "react";
import { createTermDeposit } from "../../../../tests/fixtures/instruments";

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

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  AlertTriangle: () => null,
  CheckCircle2: () => null,
  Info: () => null,
}));

const createBaseWorkingDraft = (): PortfolioSnapshot => ({
  calculationAnchorDate: "2026-01-01",
  horizonMonths: 12,
  instruments: [createTermDeposit({ id: "dep-1", name: "Main Deposit" })],
  cashFlowRules: [],
});

let mockWorkingDraft: PortfolioSnapshot = createBaseWorkingDraft();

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

beforeEach(() => {
  mockWorkingDraft = createBaseWorkingDraft();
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

  it("DeleteInstrumentDialog renders localized fallback name for unnamed cash-flow rule references", async () => {
    const unnamedRule: CashFlowRule = {
      id: "cf-unnamed-ref",
      direction: "contribution",
      targetInstrumentId: "dep-1",
      amount: 10_000,
      schedule: { kind: "one_off", date: "2026-03-01" },
    };
    mockWorkingDraft = {
      ...createBaseWorkingDraft(),
      cashFlowRules: [unnamedRule],
    };

    const store = createTestStore(jest.fn());
    store.getState().setActiveDialog("delete");

    await render(
      <InstrumentFormStoreProvider store={store}>
        <DeleteInstrumentDialog
          instrument={mockWorkingDraft.instruments[0]}
          onConfirmDelete={jest.fn()}
        />
      </InstrumentFormStoreProvider>,
    );

    const enI18n = getI18n("en");
    const enName = formatCashFlowDisplayName(enI18n, unnamedRule);
    expect(enName).toBe("Contribution");
    expect(
      screen.getByText(
        `- ${enI18n.t("portfolio.delete.cashFlowReference", { name: enName })}`,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/cf-unnamed-ref/)).toBeNull();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    const ruI18n = getI18n("ru");
    const ruName = formatCashFlowDisplayName(ruI18n, unnamedRule);
    expect(ruName).toBe("Пополнение");
    expect(
      screen.getByText(
        `- ${ruI18n.t("portfolio.delete.cashFlowReference", { name: ruName })}`,
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/cf-unnamed-ref/)).toBeNull();
  });
});
