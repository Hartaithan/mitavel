import NotFoundScreen from "@/app/+not-found";
import {
  BrandMark,
  BrandMarkLogo,
  BrandMarkWordmark,
} from "@/components/brand-mark";
import { AmbientGlow } from "@/features/app-shell/components/ambient-glow";
import { ResponsiveTabsShell } from "@/features/app-shell/components/responsive-tabs-shell";
import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { getBottomNavClearance } from "@/features/app-shell/constants/layout";
import { usePortfolioStore } from "@/store/portfolio";
import { useSettingsStore } from "@/store/settings";
import { Text } from "@/ui/text";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import React, { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";

let mockWindowDimensions = {
  width: 390,
  height: 844,
  scale: 3,
  fontScale: 1,
};

let mockSafeAreaInsets = {
  top: 47,
  bottom: 34,
  left: 0,
  right: 0,
};

let mockActiveTab = "portfolio";
let mockSlotRenderer: () => ReactNode = () => null;

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/window-dimensions")>(
      "@/../tests/mocks/window-dimensions",
    )
    .createWindowDimensionsMock(() => mockWindowDimensions),
);

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => mockSafeAreaInsets,
}));

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
  useCSSVariable: (nameOrVars: string | readonly string[]) => {
    const palette: Record<string, string> = {
      "--color-glow-core": "#531903",
      "--color-glow-mid": "#371107",
      "--color-glow-outer": "#1b0c08",
      "--color-background": "#070708",
      "--color-primary": "#fc6b20",
      "--color-ring": "#ff9a61",
      "--color-muted-foreground": "#b7b3b0",
    };
    const resolve = (name: string) => palette[name] ?? "#ffffff";
    return Array.isArray(nameOrVars)
      ? nameOrVars.map(resolve)
      : resolve(nameOrVars as string);
  },
}));

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: ReactNode }) => children,
}));

jest.mock("@rn-primitives/alert-dialog", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/rn-primitives")>(
      "@/../tests/mocks/rn-primitives",
    )
    .createAlertDialogMock(),
);

jest.mock("@/ui/bottom-sheet-surface", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/sheet-modal")>(
      "@/../tests/mocks/sheet-modal",
    )
    .createBottomSheetSurfaceMock(),
);

jest.mock("@/ui/native-only-animated-view", () => ({
  NativeOnlyAnimatedView: ({ children }: { readonly children?: ReactNode }) =>
    children,
}));

jest.mock("@/ui/toast", () => ({
  toast: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

jest.mock("lucide-react-native", () => ({
  AlertCircle: () => null,
  AlertTriangle: () => null,
  ArrowLeft: () => null,
  CalendarClock: () => null,
  CheckCircle2: () => null,
  Info: () => null,
  LayoutGrid: () => null,
  RotateCcw: () => null,
  Save: () => null,
  SlidersHorizontal: () => null,
  Wallet: () => null,
}));

jest.mock("react-native-svg", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/react-native-svg")>(
      "@/../tests/mocks/react-native-svg",
    )
    .createReactNativeSvgMock(),
);

jest.mock("expo-router", () => ({
  Link: ({ children }: { readonly children?: ReactNode }) => children,
}));

jest.mock("expo-router/ui", () => {
  const actualReact = jest.requireActual<typeof import("react")>("react");
  const { View: MockView } =
    jest.requireActual<typeof import("react-native")>("react-native");

  const Tabs = ({
    children,
    className,
  }: {
    readonly children?: ReactNode;
    readonly className?: string;
  }) =>
    actualReact.createElement(
      MockView,
      { testID: "tabs-root", className },
      children,
    );

  const TabList = ({ children }: { readonly children?: ReactNode }) =>
    actualReact.createElement(actualReact.Fragment, null, children);

  const TabSlot = ({ className }: { readonly className?: string }) =>
    actualReact.createElement(
      MockView,
      { testID: "tab-slot", className },
      mockSlotRenderer(),
    );

  const TabTrigger = ({
    name,
    asChild,
    children,
  }: {
    readonly name: string;
    readonly asChild?: boolean;
    readonly children?: ReactNode;
  }) => {
    if (!asChild || !actualReact.isValidElement(children)) {
      return actualReact.createElement(MockView, {
        testID: `hidden-trigger-${name}`,
      });
    }
    return actualReact.cloneElement(
      children as React.ReactElement<Record<string, unknown>>,
      {
        isFocused: mockActiveTab === name,
        onPress: () => {
          mockActiveTab = name;
        },
      },
    );
  };

  return { Tabs, TabList, TabSlot, TabTrigger };
});

const StatefulDestination: React.FC = () => {
  const [counter, setCounter] = useState(0);
  return (
    <ScreenContainer title="Portfolio" subtitle="Active holdings">
      <Text testID="retained-counter">{`Count: ${counter}`}</Text>
      <Pressable
        testID="increment-action"
        onPress={() => setCounter((prev) => prev + 1)}
      >
        <Text>Increment</Text>
      </Pressable>
    </ScreenContainer>
  );
};

describe("app-shell components", () => {
  beforeEach(() => {
    mockWindowDimensions = { width: 390, height: 844, scale: 3, fontScale: 1 };
    mockSafeAreaInsets = { top: 47, bottom: 34, left: 0, right: 0 };
    mockActiveTab = "portfolio";
    mockSlotRenderer = () => <StatefulDestination />;
    useSettingsStore.getState().setLocale("en");
    useSettingsStore.getState().setDisplayCurrency("RUB");
    useSettingsStore.getState().setFxRate("USD", "RUB", 90);
    usePortfolioStore.getState().replacePortfolio(
      {
        instruments: [],
        cashFlowRules: [],
        calculationAnchorDate: "2026-04-30",
        horizonMonths: 12,
      },
      { commitAsBaseline: true },
    );
  });

  it("renders AmbientGlow with 425x340 geometry, user-space radial gradient, and decorative guards", async () => {
    await render(<AmbientGlow />);

    expect(screen.queryByTestId("ambient-glow")).toBeNull();

    const glow = screen.getByTestId("ambient-glow", {
      includeHiddenElements: true,
    });
    expect(glow.props.pointerEvents).toBe("none");
    expect(glow.props.importantForAccessibility).toBe("no-hide-descendants");
    expect(glow.props.accessibilityElementsHidden).toBe(true);

    const svg = screen.getByTestId("svg-Svg", { includeHiddenElements: true });
    expect(svg.props.viewBox).toBe("0 0 425 340");
    expect(svg.props.preserveAspectRatio).toBe("none");

    const gradient = screen.getByTestId("svg-RadialGradient", {
      includeHiddenElements: true,
    });
    expect(gradient.props.gradientUnits).toBe("userSpaceOnUse");
    expect(gradient.props.cx).toBe("148.75");
    expect(gradient.props.cy).toBe("-60");
    expect(gradient.props.r).toBe("340");

    const stops = screen.getAllByTestId("svg-Stop", {
      includeHiddenElements: true,
    });
    expect(stops.map((stop) => stop.props.offset)).toEqual([
      "0%",
      "54%",
      "100%",
    ]);
  });

  it("mounts one shared decorative canvas in ResponsiveTabsShell with transparent screen surface and safe insets", async () => {
    await render(<ResponsiveTabsShell />);

    expect(
      screen.getAllByTestId("ambient-glow", { includeHiddenElements: true }),
    ).toHaveLength(1);
    expect(
      String(screen.getByTestId("screen-container").props.className),
    ).toContain("bg-transparent");
    const workspaceClass = String(
      screen.getByTestId("screen-workspace").props.className,
    );
    expect(workspaceClass).toContain("max-w-360");
    expect(workspaceClass).toContain("px-4");
    expect(workspaceClass).toContain("sm:px-7");
    expect(workspaceClass).toContain("lg:px-8");
    expect(workspaceClass).toContain("xl:px-10");

    const scrollView = screen.getByTestId("screen-scroll-view");
    expect(scrollView.props.contentContainerStyle).toEqual(
      expect.objectContaining({
        paddingTop: 47 + 18,
        paddingBottom: getBottomNavClearance(34, 1),
      }),
    );

    expect(screen.getByTestId("bottom-nav-dock")).toBeTruthy();
    expect(
      screen.getByTestId("bottom-nav-fade", { includeHiddenElements: true })
        .props.pointerEvents,
    ).toBe("none");
    expect(screen.queryByTestId("desktop-sidebar")).toBeNull();
    expect(screen.queryByTestId("header-forecast-context-inline")).toBeNull();
    expect(screen.queryByTestId("header-forecast-context-stacked")).toBeNull();
  });

  it("renders stacked desktop header context at 1024-1279 and inline context at 1280+ without sidebar duplication", async () => {
    mockWindowDimensions = { width: 1024, height: 800, scale: 2, fontScale: 1 };
    const { rerender } = await render(<ResponsiveTabsShell />);

    expect(screen.getByTestId("desktop-sidebar")).toBeTruthy();
    expect(screen.queryByTestId("bottom-nav-dock")).toBeNull();
    expect(screen.queryByTestId("bottom-nav-fade")).toBeNull();
    expect(screen.getByTestId("header-forecast-context-stacked")).toBeTruthy();
    expect(screen.queryByTestId("header-forecast-context-inline")).toBeNull();
    expect(screen.getByText("Forecast from Apr 30, 2026")).toBeTruthy();
    expect(screen.getByText("Display RUB")).toBeTruthy();
    expect(screen.getByText("Manual FX 1 USD = 90 RUB")).toBeTruthy();

    mockWindowDimensions = { width: 1280, height: 800, scale: 2, fontScale: 1 };
    await rerender(<ResponsiveTabsShell />);

    expect(screen.getByTestId("header-forecast-context-inline")).toBeTruthy();
    expect(screen.queryByTestId("header-forecast-context-stacked")).toBeNull();
    expect(screen.getAllByText("1 USD = 90 RUB")).toHaveLength(1);
    expect(screen.getAllByText("RUB")).toHaveLength(1);
    expect(screen.getAllByText("Apr 30, 2026")).toHaveLength(1);
  });

  it("updates desktop header context live when anchor, currency, FX rate, or locale changes", async () => {
    mockWindowDimensions = { width: 1366, height: 900, scale: 2, fontScale: 1 };
    mockSlotRenderer = () => (
      <ScreenContainer title="Overview">
        <Text>Placeholder content</Text>
      </ScreenContainer>
    );

    await render(<ResponsiveTabsShell />);

    expect(screen.getByText("Apr 30, 2026")).toBeTruthy();
    expect(screen.getByText("1 USD = 90 RUB")).toBeTruthy();

    await act(async () => {
      usePortfolioStore.getState().setCalculationAnchorDate("2026-07-15");
      useSettingsStore.getState().setDisplayCurrency("USD");
      useSettingsStore.getState().setFxRate("USD", "RUB", 95.5);
    });

    expect(screen.getByText("Jul 15, 2026")).toBeTruthy();
    expect(screen.getByText("USD")).toBeTruthy();
    expect(screen.getByText("1 USD = 95.5 RUB")).toBeTruthy();

    await act(async () => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(screen.getByText("Прогноз с")).toBeTruthy();
    expect(screen.getByText("Валюта")).toBeTruthy();
    expect(screen.getByText("Курс FX")).toBeTruthy();
    expect(screen.getByText("1 USD = 95,5 RUB")).toBeTruthy();
  });

  it("renders 404 recovery hero in en and ru with standalone background and no header context", async () => {
    mockWindowDimensions = { width: 1280, height: 800, scale: 2, fontScale: 1 };
    await render(<NotFoundScreen />);

    expect(
      screen.getAllByTestId("ambient-glow", { includeHiddenElements: true }),
    ).toHaveLength(1);
    expect(
      String(screen.getByTestId("screen-container").props.className),
    ).toContain("bg-background");
    expect(screen.queryByTestId("header-forecast-context-inline")).toBeNull();
    expect(screen.queryByTestId("header-forecast-context-stacked")).toBeNull();

    expect(screen.getByTestId("not-found-hero")).toBeTruthy();
    expect(
      screen.getByTestId("recovery-hero-glow-copper", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    expect(screen.getByText("404")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "The page you are looking for does not exist or was moved.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Back to Overview" }),
    ).toBeTruthy();

    await act(async () => {
      useSettingsStore.getState().setLocale("ru");
    });

    expect(screen.getByText("404")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Страница не найдена" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Запрошенная страница не существует или была перемещена.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Вернуться в Обзор" }),
    ).toBeTruthy();
  });

  it("renders WorkingDraftBar on dirty primary screens above custom banners and omits it when clean or standalone", async () => {
    mockSlotRenderer = () => (
      <ScreenContainer
        title="Overview"
        banner={<Text testID="custom-screen-banner">Custom notice</Text>}
      >
        <Text>Body content</Text>
      </ScreenContainer>
    );

    await render(<ResponsiveTabsShell />);

    expect(screen.queryByText("Unsaved draft changes")).toBeNull();
    expect(screen.getByTestId("custom-screen-banner")).toBeTruthy();

    await act(async () => {
      usePortfolioStore.getState().setHorizonMonths(24);
    });

    expect(screen.getByText("Unsaved draft changes")).toBeTruthy();
    expect(screen.getByTestId("custom-screen-banner")).toBeTruthy();

    const workspaceJson = JSON.stringify(screen.toJSON());
    const titleIndex = workspaceJson.indexOf("Overview");
    const draftBarIndex = workspaceJson.indexOf("Unsaved draft changes");
    const customBannerIndex = workspaceJson.indexOf("Custom notice");
    expect(titleIndex).toBeGreaterThan(-1);
    expect(draftBarIndex).toBeGreaterThan(titleIndex);
    expect(customBannerIndex).toBeGreaterThan(draftBarIndex);

    await render(<NotFoundScreen />);
    expect(screen.queryByText("Unsaved draft changes")).toBeNull();
  });

  it("preserves mounted destination state, selected semantics, keyboard focus ring, and enlarged Russian clearance across resizes", async () => {
    await act(async () => {
      useSettingsStore.getState().setLocale("ru");
    });
    mockWindowDimensions = {
      width: 390,
      height: 844,
      scale: 3,
      fontScale: 1.5,
    };

    const { rerender } = await render(<ResponsiveTabsShell />);

    await fireEvent.press(screen.getByTestId("increment-action"));
    expect(screen.getByTestId("retained-counter").props.children).toBe(
      "Count: 1",
    );

    const compactTabs = screen.getAllByRole("tab");
    expect(compactTabs).toHaveLength(4);
    expect(screen.getByText("Обзор")).toBeTruthy();
    expect(screen.getByText("Портфель")).toBeTruthy();
    expect(screen.getByText("Погашения")).toBeTruthy();
    expect(screen.getByText("Настройки")).toBeTruthy();

    const activeCompactTab = screen.getByTestId("nav-item-bottom-portfolio");
    expect(activeCompactTab.props.accessibilityState).toEqual({
      selected: true,
    });
    expect(String(activeCompactTab.props.className)).toContain(
      "bg-hero-action",
    );
    expect(String(activeCompactTab.props.className)).toContain(
      "web:focus-visible:ring-2",
    );

    const compactScroll = screen.getByTestId("screen-scroll-view");
    expect(compactScroll.props.contentContainerStyle).toEqual(
      expect.objectContaining({
        paddingBottom: getBottomNavClearance(34, 1.5),
      }),
    );

    mockWindowDimensions = {
      width: 1280,
      height: 800,
      scale: 2,
      fontScale: 1.5,
    };
    await rerender(<ResponsiveTabsShell />);

    expect(screen.getByTestId("retained-counter").props.children).toBe(
      "Count: 1",
    );

    const desktopTabs = screen.getAllByRole("tab");
    expect(desktopTabs).toHaveLength(4);
    const activeDesktopTab = screen.getByTestId("nav-item-sidebar-portfolio");
    expect(activeDesktopTab.props.accessibilityState).toEqual({
      selected: true,
    });
    expect(String(activeDesktopTab.props.className)).toContain(
      "bg-hero-action",
    );
    expect(String(activeDesktopTab.props.className)).toContain(
      "web:focus-visible:ring-2",
    );
  });

  it("supports non-scrolling ScreenContainer consumers with safe insets", async () => {
    mockWindowDimensions = { width: 390, height: 844, scale: 3, fontScale: 1 };
    await render(
      <ScreenContainer title="Static" scrollable={false}>
        <View testID="static-child" />
      </ScreenContainer>,
    );

    const staticBody = screen.getByTestId("screen-static-body");
    expect(staticBody.props.style).toEqual({
      paddingTop: 47 + 18,
      paddingBottom: getBottomNavClearance(34, 1),
    });
    expect(screen.getByTestId("static-child")).toBeTruthy();
  });

  it("supports BrandMark variants with/without logo and custom composition", async () => {
    const { rerender } = await render(<BrandMark showWordmark={false} />);
    expect(
      screen.getByTestId("brand-mark-logo", { includeHiddenElements: true }),
    ).toBeTruthy();
    expect(screen.queryByText("Mitavel")).toBeNull();

    await rerender(<BrandMark showLogo={false} />);
    expect(
      screen.queryByTestId("brand-mark-logo", { includeHiddenElements: true }),
    ).toBeNull();
    expect(screen.getByText("Mitavel")).toBeTruthy();

    await rerender(
      <BrandMark orientation="horizontal">
        <BrandMarkLogo size="sm" />
        <BrandMarkWordmark>Mitavel Pro</BrandMarkWordmark>
      </BrandMark>,
    );
    expect(String(screen.getByTestId("brand-mark").props.className)).toContain(
      "flex-row",
    );
    expect(screen.getByText("Mitavel Pro")).toBeTruthy();
  });
});
