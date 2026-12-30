import { WorkingDraftBar } from "@/features/draft-controls/components/working-draft-bar";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { usePortfolioStore } from "@/store/portfolio";
import { useSettingsStore } from "@/store/settings";
import { syncStorage } from "@/store/storage/sync-storage";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { PropsWithChildren } from "react";

const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();
let mockDismissDialog: (() => void) | undefined;

type MockChildrenProps = PropsWithChildren;

jest.mock("@/ui/toast", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

jest.mock("@rn-primitives/alert-dialog", () => {
  const actual = jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createAlertDialogMock();

  const MockTrackedOverlay = ({ children }: MockChildrenProps) => {
    const { onOpenChange } = actual.useRootContext();
    mockDismissDialog = () => onOpenChange(false);
    return <actual.Overlay>{children}</actual.Overlay>;
  };

  return {
    ...actual,
    Overlay: MockTrackedOverlay,
  };
});

jest.mock("@/ui/bottom-sheet-surface", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/sheet-modal")>(
      "../../../../tests/mocks/sheet-modal",
    )
    .createBottomSheetSurfaceMock(),
);

jest.mock("@/ui/native-only-animated-view", () => ({
  NativeOnlyAnimatedView: ({ children }: MockChildrenProps) => <>{children}</>,
}));

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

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
  RotateCcw: () => null,
  Save: () => null,
}));

const BASELINE_SNAPSHOT: PortfolioSnapshot = {
  instruments: [],
  cashFlowRules: [],
  calculationAnchorDate: "2026-01-01",
  horizonMonths: 12,
};

const makeDirtyDraft = (): void => {
  usePortfolioStore.getState().setHorizonMonths(24);
};

describe("WorkingDraftBar", () => {
  beforeEach(() => {
    mockToastSuccess.mockClear();
    mockToastError.mockClear();
    mockDismissDialog = undefined;
    jest.restoreAllMocks();
    useSettingsStore.getState().setLocale("en");
    usePortfolioStore
      .getState()
      .replacePortfolio(BASELINE_SNAPSHOT, { commitAsBaseline: true });
  });

  it("renders nothing when the working draft matches the saved baseline", async () => {
    const { toJSON } = await render(<WorkingDraftBar />);
    expect(toJSON()).toBeNull();
  });

  it("renders status banner and actions when the working draft is dirty", async () => {
    makeDirtyDraft();

    await render(<WorkingDraftBar />);

    expect(screen.root?.props.role).toBe("status");
    expect(screen.getByText("Unsaved draft changes")).toBeTruthy();
    expect(screen.getByText("Live projection active")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Revert" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save baseline" })).toBeTruthy();
  });

  it("commits baseline immediately and emits a success toast on Save baseline", async () => {
    makeDirtyDraft();

    await render(<WorkingDraftBar />);
    await fireEvent.press(screen.getByText("Save baseline"));

    const state = usePortfolioStore.getState();
    expect(state.isDirty).toBe(false);
    expect(state.savedBaseline.horizonMonths).toBe(24);
    expect(screen.queryByText("Unsaved draft changes")).toBeNull();
    expect(mockToastSuccess).toHaveBeenCalledWith("Baseline saved");
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it("emits an error toast instead of success when Save baseline hits storage unavailability", async () => {
    makeDirtyDraft();
    jest.spyOn(syncStorage, "setItem").mockImplementation(() => {
      throw new Error("storage unavailable");
    });

    await render(<WorkingDraftBar />);
    await fireEvent.press(screen.getByText("Save baseline"));

    const state = usePortfolioStore.getState();
    expect(state.isDirty).toBe(false);
    expect(state.savedBaseline.horizonMonths).toBe(24);
    expect(state.storageUnavailable).toBe(true);
    expect(screen.queryByText("Unsaved draft changes")).toBeNull();
    expect(mockToastError).toHaveBeenCalledWith(
      "Applied in memory, but device storage is unavailable",
    );
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });

  it("opens confirmation dialog on Revert and restores baseline on confirm", async () => {
    makeDirtyDraft();

    await render(<WorkingDraftBar />);
    await fireEvent.press(screen.getByText("Revert"));

    expect(screen.getByText("Revert draft changes?")).toBeTruthy();
    expect(
      screen.getByText(
        "All unsaved edits to instruments, cash-flow rules, and forecast settings will be discarded and restored to the last saved baseline.",
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByText("Revert changes"));

    const state = usePortfolioStore.getState();
    expect(state.isDirty).toBe(false);
    expect(state.workingDraft.horizonMonths).toBe(12);
    expect(screen.queryByText("Revert draft changes?")).toBeNull();
    expect(screen.queryByText("Unsaved draft changes")).toBeNull();
    expect(mockToastSuccess).toHaveBeenCalledWith(
      "Draft reverted to saved baseline",
    );
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it("emits an error toast when confirmed Revert hits storage unavailability", async () => {
    makeDirtyDraft();
    jest.spyOn(syncStorage, "setItem").mockImplementation(() => {
      throw new Error("storage unavailable");
    });

    await render(<WorkingDraftBar />);
    await fireEvent.press(screen.getByText("Revert"));
    await fireEvent.press(screen.getByText("Revert changes"));

    const state = usePortfolioStore.getState();
    expect(state.isDirty).toBe(false);
    expect(state.workingDraft.horizonMonths).toBe(12);
    expect(state.storageUnavailable).toBe(true);
    expect(mockToastError).toHaveBeenCalledWith(
      "Applied in memory, but device storage is unavailable",
    );
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });

  it("preserves working draft when Revert dialog is canceled", async () => {
    makeDirtyDraft();

    await render(<WorkingDraftBar />);
    await fireEvent.press(screen.getByText("Revert"));
    await fireEvent.press(screen.getByText("Cancel"));

    const state = usePortfolioStore.getState();
    expect(state.isDirty).toBe(true);
    expect(state.workingDraft.horizonMonths).toBe(24);
    expect(screen.queryByText("Revert draft changes?")).toBeNull();
    expect(screen.getByText("Unsaved draft changes")).toBeTruthy();
    expect(mockToastSuccess).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it("preserves working draft when Revert dialog is dismissed via onOpenChange", async () => {
    makeDirtyDraft();

    await render(<WorkingDraftBar />);
    await fireEvent.press(screen.getByText("Revert"));
    expect(screen.getByText("Revert draft changes?")).toBeTruthy();

    await act(() => {
      mockDismissDialog?.();
    });

    const state = usePortfolioStore.getState();
    expect(state.isDirty).toBe(true);
    expect(state.workingDraft.horizonMonths).toBe(24);
    expect(screen.queryByText("Revert draft changes?")).toBeNull();
    expect(screen.getByText("Unsaved draft changes")).toBeTruthy();
    expect(mockToastSuccess).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
  });

  it("renders Russian localization for bar, dialog, and toasts", async () => {
    useSettingsStore.getState().setLocale("ru");
    makeDirtyDraft();

    await render(<WorkingDraftBar />);

    expect(screen.getByText("Несохраненные изменения")).toBeTruthy();
    expect(screen.getByText("Живой прогноз активен")).toBeTruthy();
    expect(screen.getByText("Сбросить")).toBeTruthy();
    expect(screen.getByText("Сохранить базу")).toBeTruthy();

    await fireEvent.press(screen.getByText("Сбросить"));
    expect(screen.getByText("Сбросить изменения черновика?")).toBeTruthy();
    expect(screen.getByText("Отмена")).toBeTruthy();

    await fireEvent.press(screen.getByText("Сбросить изменения"));
    expect(mockToastSuccess).toHaveBeenCalledWith(
      "Черновик сброшен к сохраненной базе",
    );
  });
});
