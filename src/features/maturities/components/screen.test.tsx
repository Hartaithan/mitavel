import {
  createSavingsAccount,
  createTermDeposit,
} from "@/../tests/fixtures/instruments";
import { MaturitiesScreen } from "@/features/maturities/components/screen";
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

describe("MaturitiesScreen", () => {
  beforeEach(() => {
    mockToastInfo.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
    useSettingsStore.getState().setLocale("en");
    resetPortfolioStore();
  });

  it("renders dedicated empty state with heading, copy, and add CTA when portfolio is empty", async () => {
    const en = getI18n("en");

    await render(<MaturitiesScreen />);

    expect(screen.getByText(en.t("nav.maturities"))).toBeTruthy();
    expect(
      screen.getByText(en.t("maturities.header.emptySubtitle")),
    ).toBeTruthy();
    expect(screen.getByTestId("maturities-empty-state")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: en.t("maturities.empty.title") }),
    ).toBeTruthy();
    expect(screen.getByText(en.t("maturities.empty.description"))).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: en.t("maturities.empty.addTermDeposit"),
      }),
    ).toBeTruthy();

    expect(
      screen.queryByText(en.t("shell.placeholders.maturities")),
    ).toBeNull();
    expect(screen.queryByText(en.t("draft.unsavedChanges"))).toBeNull();
  });

  it("renders dedicated empty state when portfolio contains only savings accounts", async () => {
    const en = getI18n("en");
    const savingsSnapshot: PortfolioSnapshot = {
      ...EMPTY_SNAPSHOT,
      instruments: [
        createSavingsAccount({
          id: "sav-1",
          name: "Bank E Savings Account",
        }),
      ],
    };
    resetPortfolioStore(savingsSnapshot);

    await render(<MaturitiesScreen />);

    expect(screen.getByTestId("maturities-empty-state")).toBeTruthy();
    expect(
      screen.getByText(en.t("maturities.header.emptySubtitle")),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: en.t("maturities.empty.addTermDeposit"),
      }),
    ).toBeTruthy();
    expect(
      screen.queryByText(en.t("shell.placeholders.maturities")),
    ).toBeNull();
  });

  it("renders dedicated empty state when all term deposits are already matured", async () => {
    const en = getI18n("en");
    const maturedSnapshot: PortfolioSnapshot = {
      ...EMPTY_SNAPSHOT,
      calculationAnchorDate: "2026-06-01",
      instruments: [
        createTermDeposit({
          id: "dep-matured",
          name: "Matured Deposit",
          startDate: "2025-01-01",
          maturityDate: "2026-05-31",
        }),
      ],
    };
    resetPortfolioStore(maturedSnapshot);

    await render(<MaturitiesScreen />);

    expect(screen.getByTestId("maturities-empty-state")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: en.t("maturities.empty.addTermDeposit"),
      }),
    ).toBeTruthy();
    expect(
      screen.queryByText(en.t("shell.placeholders.maturities")),
    ).toBeNull();
  });

  it("omits empty state and renders non-empty content for boundary and planned upcoming term deposits", async () => {
    const en = getI18n("en");
    const boundarySnapshot: PortfolioSnapshot = {
      ...EMPTY_SNAPSHOT,
      calculationAnchorDate: "2026-06-01",
      instruments: [
        createTermDeposit({
          id: "dep-boundary",
          name: "Boundary Deposit",
          startDate: "2025-06-01",
          maturityDate: "2026-06-01",
        }),
      ],
    };
    resetPortfolioStore(boundarySnapshot);

    const { unmount } = await render(<MaturitiesScreen />);

    expect(screen.queryByTestId("maturities-empty-state")).toBeNull();
    expect(
      screen.queryByText(en.t("maturities.header.emptySubtitle")),
    ).toBeNull();
    expect(
      screen.getByText(en.t("shell.placeholders.maturities")),
    ).toBeTruthy();

    await unmount();

    const plannedSnapshot: PortfolioSnapshot = {
      ...EMPTY_SNAPSHOT,
      calculationAnchorDate: "2026-06-01",
      instruments: [
        createTermDeposit({
          id: "dep-planned",
          name: "Planned Deposit",
          startDate: "2026-09-01",
          maturityDate: "2027-03-01",
        }),
      ],
    };
    resetPortfolioStore(plannedSnapshot);

    await render(<MaturitiesScreen />);

    expect(screen.queryByTestId("maturities-empty-state")).toBeNull();
    expect(
      screen.queryByText(en.t("maturities.header.emptySubtitle")),
    ).toBeNull();
    expect(
      screen.getByText(en.t("shell.placeholders.maturities")),
    ).toBeTruthy();
  });

  it("transitions to empty state when calculationAnchorDate moves past all maturities and restores on revert", async () => {
    const en = getI18n("en");
    const baselineWithDeposit: PortfolioSnapshot = {
      ...EMPTY_SNAPSHOT,
      calculationAnchorDate: "2026-06-01",
      instruments: [
        createTermDeposit({
          id: "dep-1",
          name: "Bank A Deposit",
          startDate: "2026-01-01",
          maturityDate: "2026-10-01",
        }),
      ],
    };
    resetPortfolioStore(baselineWithDeposit, baselineWithDeposit);

    await render(<MaturitiesScreen />);

    expect(screen.queryByTestId("maturities-empty-state")).toBeNull();
    expect(
      screen.getByText(en.t("shell.placeholders.maturities")),
    ).toBeTruthy();

    await act(() => {
      usePortfolioStore.getState().setCalculationAnchorDate("2026-10-02");
    });

    expect(screen.getByTestId("maturities-empty-state")).toBeTruthy();
    expect(
      screen.getByText(en.t("maturities.header.emptySubtitle")),
    ).toBeTruthy();
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();

    await act(() => {
      usePortfolioStore.getState().revertDraftToBaseline();
    });

    expect(screen.queryByTestId("maturities-empty-state")).toBeNull();
    expect(
      screen.getByText(en.t("shell.placeholders.maturities")),
    ).toBeTruthy();
    expect(screen.queryByText(en.t("draft.unsavedChanges"))).toBeNull();
  });

  it("creates a term deposit directly from Maturities empty state and transitions out of empty state", async () => {
    const en = getI18n("en");

    await render(<MaturitiesScreen />);

    await fireEvent.press(
      screen.getByRole("button", {
        name: en.t("maturities.empty.addTermDeposit"),
      }),
    );

    expect(screen.getByText(en.t("portfolio.form.addTitle"))).toBeTruthy();
    expect(
      screen.getByText(en.t("portfolio.form.maturityDateLabel")),
    ).toBeTruthy();

    await fireEvent.changeText(
      screen.getByPlaceholderText(en.t("portfolio.form.namePlaceholder")),
      "Maturity Deposit",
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
    expect(state.workingDraft.instruments[0]?.kind).toBe("term_deposit");
    expect(state.workingDraft.instruments[0]?.name).toBe("Maturity Deposit");
    expect(state.savedBaseline.instruments).toHaveLength(0);
    expect(state.isDirty).toBe(true);

    expect(mockToastSuccess).toHaveBeenCalledTimes(1);
    expect(mockToastSuccess).toHaveBeenCalledWith(
      en.t("portfolio.toast.instrumentCreated", { name: "Maturity Deposit" }),
    );

    expect(screen.queryByText(en.t("portfolio.form.addTitle"))).toBeNull();
    expect(screen.queryByTestId("maturities-empty-state")).toBeNull();
    expect(
      screen.queryByText(en.t("maturities.header.emptySubtitle")),
    ).toBeNull();
    expect(
      screen.getByText(en.t("shell.placeholders.maturities")),
    ).toBeTruthy();
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();
  });

  it("keeps empty state visible and draft empty when dismissing the add sheet without saving", async () => {
    const en = getI18n("en");

    await render(<MaturitiesScreen />);

    await fireEvent.press(
      screen.getByRole("button", {
        name: en.t("maturities.empty.addTermDeposit"),
      }),
    );
    expect(screen.getByText(en.t("portfolio.form.addTitle"))).toBeTruthy();

    await fireEvent.press(screen.getByText(en.t("common.cancel")));

    expect(screen.queryByText(en.t("portfolio.form.addTitle"))).toBeNull();
    expect(usePortfolioStore.getState().workingDraft.instruments).toHaveLength(
      0,
    );
    expect(screen.getByTestId("maturities-empty-state")).toBeTruthy();
  });

  it("stays in Maturities empty state when user switches to savings account and submits", async () => {
    const en = getI18n("en");

    await render(<MaturitiesScreen />);

    await fireEvent.press(
      screen.getByRole("button", {
        name: en.t("maturities.empty.addTermDeposit"),
      }),
    );

    await fireEvent.press(
      screen.getByText(en.t("portfolio.form.kind.savings")),
    );

    await fireEvent.changeText(
      screen.getByPlaceholderText(en.t("portfolio.form.namePlaceholder")),
      "Liquid Reserve",
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText(en.t("portfolio.form.balancePlaceholder")),
      "250000",
    );
    await fireEvent.changeText(
      screen.getByPlaceholderText(en.t("portfolio.form.ratePlaceholder")),
      "14",
    );

    await fireEvent.press(
      screen.getByText(en.t("portfolio.form.createSubmit")),
    );

    const state = usePortfolioStore.getState();
    expect(state.workingDraft.instruments).toHaveLength(1);
    expect(state.workingDraft.instruments[0]?.kind).toBe("savings_account");
    expect(state.workingDraft.instruments[0]?.name).toBe("Liquid Reserve");
    expect(state.isDirty).toBe(true);

    expect(mockToastError).not.toHaveBeenCalled();
    expect(screen.queryByText(en.t("portfolio.form.addTitle"))).toBeNull();
    expect(screen.getByTestId("maturities-empty-state")).toBeTruthy();
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();
  });

  it("keeps WorkingDraftBar visible when the last upcoming term deposit is removed from a saved baseline", async () => {
    const en = getI18n("en");
    const baselineWithDeposit: PortfolioSnapshot = {
      ...EMPTY_SNAPSHOT,
      instruments: [createTermDeposit({ id: "dep-1", name: "Bank A Deposit" })],
    };
    resetPortfolioStore(baselineWithDeposit, baselineWithDeposit);

    await render(<MaturitiesScreen />);

    expect(screen.queryByTestId("maturities-empty-state")).toBeNull();

    await act(() => {
      usePortfolioStore.getState().removeInstrument("dep-1");
    });

    expect(screen.getByTestId("maturities-empty-state")).toBeTruthy();
    expect(screen.getByText(en.t("draft.unsavedChanges"))).toBeTruthy();
    expect(
      screen.getByRole("button", { name: en.t("draft.revert") }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: en.t("draft.saveBaseline") }),
    ).toBeTruthy();
  });

  it("renders Russian title, subtitle, empty-state copy, heading, and add button when locale is ru", async () => {
    useSettingsStore.getState().setLocale("ru");
    const ru = getI18n("ru");

    await render(<MaturitiesScreen />);

    expect(screen.getByText(ru.t("nav.maturities"))).toBeTruthy();
    expect(
      screen.getByText(ru.t("maturities.header.emptySubtitle")),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: ru.t("maturities.empty.title") }),
    ).toBeTruthy();
    expect(screen.getByText(ru.t("maturities.empty.description"))).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: ru.t("maturities.empty.addTermDeposit"),
      }),
    ).toBeTruthy();
  });
});
