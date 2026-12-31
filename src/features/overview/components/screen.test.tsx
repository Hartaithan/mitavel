import { createTermDeposit } from "@/../tests/fixtures/instruments";
import { OverviewScreen } from "@/features/overview/components/screen";
import { getI18n } from "@/i18n/i18n";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import { usePortfolioStore } from "@/store/portfolio";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { PropsWithChildren } from "react";

const mockToastInfo = jest.fn();
const mockToastSuccess = jest.fn();
const mockToastError = jest.fn();

jest.mock("@/ui/toast", () => ({
  toast: {
    info: (...args: unknown[]) => mockToastInfo(...args),
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

jest.mock("@/utils/modal-close-scheduler", () => ({
  scheduleAfterDialogClose: (cb: () => void) => cb(),
}));

jest.mock("@/ui/sheet-modal", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/sheet-modal")>(
      "../../../../tests/mocks/sheet-modal",
    )
    .createSheetModalMock(),
);

jest.mock("@/ui/bottom-sheet-surface", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/sheet-modal")>(
      "../../../../tests/mocks/sheet-modal",
    )
    .createBottomSheetSurfaceMock(),
);

jest.mock("@rn-primitives/slot", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createSlotMock(),
);

jest.mock("@rn-primitives/alert-dialog", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/rn-primitives")>(
      "../../../../tests/mocks/rn-primitives",
    )
    .createAlertDialogMock(),
);

jest.mock("@/ui/native-only-animated-view", () => ({
  NativeOnlyAnimatedView: ({ children }: PropsWithChildren) => <>{children}</>,
}));

jest.mock("@/ui/keyboard-accessory", () => ({
  KeyboardAccessory: () => null,
}));

jest.mock("@/ui/collapsible", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/form-fields")>(
      "../../../../tests/mocks/form-fields",
    )
    .createCollapsibleMock(),
);

jest.mock("@/ui/switch", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/form-fields")>(
      "../../../../tests/mocks/form-fields",
    )
    .createSwitchMock(),
);

jest.mock("@/features/form/components/form-select-field", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/form-fields")>(
      "../../../../tests/mocks/form-fields",
    )
    .createFormSelectFieldMock(),
);

jest.mock("@/features/form/components/form-date-field", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/form-fields")>(
      "../../../../tests/mocks/form-fields",
    )
    .createFormDateFieldMock(),
);

jest.mock("uniwind", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/uniwind")>(
      "../../../../tests/mocks/uniwind",
    )
    .createUniwindMock(),
);

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

jest.mock("lucide-react-native", () =>
  jest
    .requireActual<typeof import("../../../../tests/mocks/lucide")>(
      "../../../../tests/mocks/lucide",
    )
    .createLucideIconsMock(),
);

const EMPTY_SNAPSHOT: PortfolioSnapshot = {
  calculationAnchorDate: "2026-01-01",
  horizonMonths: 12,
  instruments: [],
  cashFlowRules: [],
};

const resetPortfolioStore = (
  workingDraft: PortfolioSnapshot = EMPTY_SNAPSHOT,
  savedBaseline: PortfolioSnapshot = workingDraft,
): void => {
  usePortfolioStore.setState({
    workingDraft,
    savedBaseline,
    isDirty: workingDraft !== savedBaseline,
    storageUnavailable: false,
  });
};

describe("OverviewScreen", () => {
  beforeEach(() => {
    mockToastInfo.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
    useSettingsStore.getState().setLocale("en");
    resetPortfolioStore();
  });

  it("renders onboarding empty state with actions and three capability highlights when empty", async () => {
    const en = getI18n("en");

    await render(<OverviewScreen />);

    expect(screen.getByText(en.t("nav.overview"))).toBeTruthy();
    expect(
      screen.getByText(en.t("overview.header.emptySubtitle")),
    ).toBeTruthy();
    expect(screen.getByTestId("overview-onboarding-empty-state")).toBeTruthy();
    expect(screen.getByText(en.t("overview.empty.title"))).toBeTruthy();
    expect(screen.getByText(en.t("overview.empty.description"))).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: en.t("overview.empty.addFirstInstrument"),
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: en.t("backup.importButton") }),
    ).toBeTruthy();

    expect(
      screen.getByText(en.t("overview.empty.highlights.taxAndInflationTitle")),
    ).toBeTruthy();
    expect(
      screen.getByText(
        en.t("overview.empty.highlights.taxAndInflationDescription"),
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(en.t("overview.empty.highlights.maturityAlertsTitle")),
    ).toBeTruthy();
    expect(
      screen.getByText(
        en.t("overview.empty.highlights.maturityAlertsDescription"),
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(en.t("overview.empty.highlights.expenseCoverageTitle")),
    ).toBeTruthy();
    expect(
      screen.getByText(
        en.t("overview.empty.highlights.expenseCoverageDescription"),
      ),
    ).toBeTruthy();

    expect(screen.queryByText(en.t("shell.placeholders.overview"))).toBeNull();
    expect(screen.queryByText(en.t("draft.unsavedChanges"))).toBeNull();
  });

  it("creates the first instrument directly from Overview and transitions out of onboarding", async () => {
    const en = getI18n("en");

    await render(<OverviewScreen />);

    await fireEvent.press(
      screen.getByRole("button", {
        name: en.t("overview.empty.addFirstInstrument"),
      }),
    );

    expect(screen.getByText(en.t("portfolio.form.addTitle"))).toBeTruthy();

    await fireEvent.changeText(
      screen.getByPlaceholderText(en.t("portfolio.form.namePlaceholder")),
      "First Deposit",
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText(en.t("portfolio.form.balancePlaceholder")),
      "500000",
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText(en.t("portfolio.form.ratePlaceholder")),
      "18",
    );

    await fireEvent.press(
      screen.getByText(en.t("portfolio.form.createSubmit")),
    );

    const state = usePortfolioStore.getState();
    expect(state.workingDraft.instruments).toHaveLength(1);
    expect(state.workingDraft.instruments[0]?.name).toBe("First Deposit");
    expect(state.savedBaseline.instruments).toHaveLength(0);
    expect(state.isDirty).toBe(true);

    expect(mockToastSuccess).toHaveBeenCalledTimes(1);
    expect(mockToastSuccess).toHaveBeenCalledWith(
      en.t("portfolio.toast.instrumentCreated", { name: "First Deposit" }),
    );

    expect(screen.queryByText(en.t("portfolio.form.addTitle"))).toBeNull();
    expect(screen.queryByTestId("overview-onboarding-empty-state")).toBeNull();
    expect(
      screen.queryByText(en.t("overview.header.emptySubtitle")),
    ).toBeNull();
    expect(screen.getByText(en.t("shell.placeholders.overview"))).toBeTruthy();
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();
  });

  it("keeps onboarding visible and draft empty when dismissing the add modal without saving", async () => {
    const en = getI18n("en");

    await render(<OverviewScreen />);

    await fireEvent.press(
      screen.getByRole("button", {
        name: en.t("overview.empty.addFirstInstrument"),
      }),
    );
    expect(screen.getByText(en.t("portfolio.form.addTitle"))).toBeTruthy();

    await fireEvent.press(screen.getByText(en.t("common.cancel")));

    expect(screen.queryByText(en.t("portfolio.form.addTitle"))).toBeNull();
    expect(usePortfolioStore.getState().workingDraft.instruments).toHaveLength(
      0,
    );
    expect(screen.getByTestId("overview-onboarding-empty-state")).toBeTruthy();
  });

  it("emits the temporary backup-import info toast without mutating workingDraft", async () => {
    const en = getI18n("en");

    await render(<OverviewScreen />);

    await fireEvent.press(
      screen.getByRole("button", { name: en.t("backup.importButton") }),
    );

    expect(mockToastInfo).toHaveBeenCalledTimes(1);
    expect(mockToastInfo).toHaveBeenCalledWith(
      "JSON backup import is coming soon with backup settings.",
    );
    expect(usePortfolioStore.getState().workingDraft.instruments).toHaveLength(
      0,
    );
    expect(screen.getByTestId("overview-onboarding-empty-state")).toBeTruthy();
  });

  it("transitions out of onboarding when instruments are restored into workingDraft", async () => {
    const en = getI18n("en");
    const baselineWithDeposit: PortfolioSnapshot = {
      ...EMPTY_SNAPSHOT,
      instruments: [createTermDeposit({ id: "dep-1", name: "Bank A Deposit" })],
    };
    resetPortfolioStore(EMPTY_SNAPSHOT, baselineWithDeposit);

    await render(<OverviewScreen />);

    expect(screen.getByTestId("overview-onboarding-empty-state")).toBeTruthy();
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();

    await act(() => {
      usePortfolioStore.getState().revertDraftToBaseline();
    });

    expect(screen.queryByTestId("overview-onboarding-empty-state")).toBeNull();
    expect(screen.getByText(en.t("shell.placeholders.overview"))).toBeTruthy();
    expect(screen.queryByText(en.t("draft.unsavedChanges"))).toBeNull();
  });

  it("keeps WorkingDraftBar visible when the last instrument is removed from a saved baseline", async () => {
    const en = getI18n("en");
    const baselineWithDeposit: PortfolioSnapshot = {
      ...EMPTY_SNAPSHOT,
      instruments: [createTermDeposit({ id: "dep-1", name: "Bank A Deposit" })],
    };
    resetPortfolioStore(baselineWithDeposit, baselineWithDeposit);

    await render(<OverviewScreen />);

    expect(screen.queryByTestId("overview-onboarding-empty-state")).toBeNull();

    await act(() => {
      usePortfolioStore.getState().removeInstrument("dep-1");
    });

    expect(screen.getByTestId("overview-onboarding-empty-state")).toBeTruthy();
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();
    expect(
      screen.getByRole("button", { name: en.t("draft.revert") }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: en.t("draft.saveBaseline") }),
    ).toBeTruthy();
  });

  it("renders Russian onboarding copy, highlights, and accessible buttons when locale is ru", async () => {
    useSettingsStore.getState().setLocale("ru");
    const ru = getI18n("ru");

    await render(<OverviewScreen />);

    expect(screen.getByText(ru.t("nav.overview"))).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.header.emptySubtitle")),
    ).toBeTruthy();
    expect(screen.getByText(ru.t("overview.empty.title"))).toBeTruthy();
    expect(screen.getByText(ru.t("overview.empty.description"))).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: ru.t("overview.empty.addFirstInstrument"),
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: ru.t("backup.importButton") }),
    ).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.empty.highlights.taxAndInflationTitle")),
    ).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.empty.highlights.maturityAlertsTitle")),
    ).toBeTruthy();
    expect(
      screen.getByText(ru.t("overview.empty.highlights.expenseCoverageTitle")),
    ).toBeTruthy();
  });
});
