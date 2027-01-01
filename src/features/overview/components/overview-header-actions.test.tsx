import { OverviewHeaderActions } from "@/features/overview/components/overview-header-actions";
import { getI18n } from "@/i18n/i18n";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

const mockPush = jest.fn();

jest.mock("expo-router", () => ({
  useRouter: () => ({
    push: mockPush,
  }),
}));

jest.mock("uniwind", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/uniwind")>(
      "@/../tests/mocks/uniwind",
    )
    .createUniwindMock(),
);

jest.mock("lucide-react-native", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/lucide")>(
      "@/../tests/mocks/lucide",
    )
    .createLucideIconsMock(),
);

describe("OverviewHeaderActions", () => {
  beforeEach(() => {
    mockPush.mockReset();
    useSettingsStore.getState().setLocale("en");
  });

  afterEach(async () => {
    await act(() => {
      useSettingsStore.getState().setLocale("en");
    });
  });

  it("navigates to /portfolio and /maturities when buttons are pressed", async () => {
    await render(<OverviewHeaderActions hasUrgentMaturity={false} />);

    await fireEvent.press(screen.getByTestId("overview-header-search"));
    await fireEvent.press(screen.getByTestId("overview-header-maturities"));

    expect(mockPush).toHaveBeenNthCalledWith(1, "/portfolio");
    expect(mockPush).toHaveBeenNthCalledWith(2, "/maturities");
  });

  it("shows urgent dot only when hasUrgentMaturity is true", async () => {
    const { rerender } = await render(
      <OverviewHeaderActions hasUrgentMaturity={false} />,
    );

    expect(
      screen.queryByTestId("overview-header-urgent-dot", {
        includeHiddenElements: true,
      }),
    ).toBeNull();

    await rerender(<OverviewHeaderActions hasUrgentMaturity={true} />);

    const dot = screen.getByTestId("overview-header-urgent-dot", {
      includeHiddenElements: true,
    });
    expect(dot).toBeTruthy();
    expect(dot.props["aria-hidden"]).toBe(true);
  });

  it("applies explicit non-conflicting dimension classes to both buttons", async () => {
    await render(<OverviewHeaderActions hasUrgentMaturity={false} />);

    const searchButton = screen.getByTestId("overview-header-search");
    const maturitiesButton = screen.getByTestId("overview-header-maturities");

    for (const button of [searchButton, maturitiesButton]) {
      const classes = String(button.props.className).split(/\s+/);
      expect(classes).toContain("h-11");
      expect(classes).toContain("min-h-11");
      expect(classes).toContain("w-11");
      expect(classes).toContain("min-w-11");
      expect(classes).toContain("sm:h-11");
      expect(classes).toContain("sm:w-11");
      expect(classes).toContain("lg:h-9");
      expect(classes).toContain("lg:w-9");
      expect(classes).not.toContain("p-0");
    }
  });

  it("uses localized accessibility labels in en and ru for regular and urgent states", async () => {
    const en = getI18n("en");
    const ru = getI18n("ru");

    const { rerender } = await render(
      <OverviewHeaderActions hasUrgentMaturity={false} />,
    );

    expect(
      screen.getByRole("button", {
        name: en.t("overview.header.searchPortfolio"),
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: en.t("overview.header.upcomingMaturities"),
      }),
    ).toBeTruthy();

    await rerender(<OverviewHeaderActions hasUrgentMaturity={true} />);

    expect(
      screen.getByRole("button", {
        name: en.t("overview.header.upcomingMaturitiesUrgent"),
      }),
    ).toBeTruthy();

    await act(() => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(
      screen.getByRole("button", {
        name: ru.t("overview.header.searchPortfolio"),
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: ru.t("overview.header.upcomingMaturitiesUrgent"),
      }),
    ).toBeTruthy();

    await rerender(<OverviewHeaderActions hasUrgentMaturity={false} />);

    expect(
      screen.getByRole("button", {
        name: ru.t("overview.header.upcomingMaturities"),
      }),
    ).toBeTruthy();
  });
});
