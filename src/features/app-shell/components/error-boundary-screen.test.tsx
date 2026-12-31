import { AppErrorBoundary } from "@/features/app-shell/components/error-boundary-screen";
import { useSettingsStore } from "@/store/settings";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import type { ComponentType, ReactNode } from "react";

jest.mock("uniwind", () => ({
  withUniwind: (Component: ComponentType<unknown>) => Component,
  useCSSVariable: (nameOrVars: string | readonly string[]) => {
    const palette: Record<string, string> = {
      "--color-negative": "#e57373",
      "--color-background": "#070708",
    };
    const resolve = (name: string) => palette[name] ?? "#ffffff";
    return Array.isArray(nameOrVars)
      ? nameOrVars.map(resolve)
      : resolve(nameOrVars as string);
  },
}));

jest.mock("react-native-svg", () =>
  jest
    .requireActual<typeof import("@/../tests/mocks/react-native-svg")>(
      "@/../tests/mocks/react-native-svg",
    )
    .createReactNativeSvgMock(),
);

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: ReactNode }) => children,
}));

jest.mock("lucide-react-native", () => ({
  RotateCcw: () => null,
}));

const globalWithDev = globalThis as { __DEV__?: boolean };
const originalDev = globalWithDev.__DEV__;

describe("AppErrorBoundary", () => {
  beforeEach(() => {
    globalWithDev.__DEV__ = originalDev;
    useSettingsStore.getState().setLocale("en");
  });

  afterAll(() => {
    globalWithDev.__DEV__ = originalDev;
  });

  it("renders a self-contained dark alert recovery screen in English and invokes retry", async () => {
    const retry = jest.fn(() => Promise.resolve());

    await render(<AppErrorBoundary error={new Error("Boom")} retry={retry} />);

    const container = screen.getByTestId("error-boundary-screen");
    expect(container.props.role).toBe("alert");
    expect(String(container.props.className)).toContain("bg-background");
    expect(screen.getByTestId("error-boundary-hero")).toBeTruthy();
    expect(
      screen.getByTestId("recovery-hero-glow-negative", {
        includeHiddenElements: true,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Something went wrong" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "An unexpected error interrupted this screen. Your local data remains safely stored on this device.",
      ),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("renders localized Russian copy when locale is ru", async () => {
    useSettingsStore.getState().setLocale("ru");

    await render(
      <AppErrorBoundary
        error={new Error("Render crash")}
        retry={() => Promise.resolve()}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Что-то пошло не так" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Непредвиденная ошибка прервала отображение экрана. Ваши локальные данные надежно сохранены на устройстве.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Повторить" })).toBeTruthy();
  });

  it("handles a rejected retry promise without throwing an unhandled rejection", async () => {
    const retry = jest.fn(() => Promise.reject(new Error("Retry failed")));

    await render(<AppErrorBoundary error={new Error("Boom")} retry={retry} />);

    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    await act(async () => {
      await Promise.resolve();
    });

    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("shows diagnostic message only in development builds and hides it in production", async () => {
    globalWithDev.__DEV__ = true;
    const { rerender } = await render(
      <AppErrorBoundary
        error={new Error("Unexpected null reference")}
        retry={() => Promise.resolve()}
      />,
    );

    expect(screen.getByTestId("error-boundary-dev-message")).toBeTruthy();
    expect(screen.getByText("Unexpected null reference")).toBeTruthy();

    globalWithDev.__DEV__ = false;
    await rerender(
      <AppErrorBoundary
        error={new Error("Unexpected null reference")}
        retry={() => Promise.resolve()}
      />,
    );

    expect(screen.queryByTestId("error-boundary-dev-message")).toBeNull();
    expect(screen.queryByText("Unexpected null reference")).toBeNull();
  });
});
