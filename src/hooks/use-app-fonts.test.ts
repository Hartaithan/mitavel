import { APP_FONTS, APP_FONT_TOKENS } from "@/constants/fonts";
import { useAppFonts } from "@/hooks/use-app-fonts";
import { renderHook } from "@testing-library/react-native";
import * as SplashScreen from "expo-splash-screen";

const mockUseFonts = jest.fn<readonly [boolean, Error | null], [unknown]>();

jest.mock("expo-font", () => ({
  useFonts: (map: unknown) => mockUseFonts(map),
}));

jest.mock("expo-splash-screen", () => ({
  hideAsync: jest.fn(() => Promise.resolve()),
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
}));

describe("useAppFonts", () => {
  beforeEach(() => {
    mockUseFonts.mockReset();
    (SplashScreen.hideAsync as jest.Mock).mockResolvedValue(undefined);
  });

  it("registers all fonts from APP_FONTS and keeps splash visible while loading", async () => {
    mockUseFonts.mockReturnValue([false, null]);

    const { result } = await renderHook(() => useAppFonts());

    expect(result.current).toBe(false);
    expect(mockUseFonts).toHaveBeenCalledTimes(1);
    expect(mockUseFonts).toHaveBeenCalledWith(APP_FONTS);
    expect(Object.keys(APP_FONTS)).toEqual(
      APP_FONT_TOKENS.map((token) => token.face),
    );
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
  });

  it("marks fonts ready and hides splash screen once after load succeeds", async () => {
    mockUseFonts.mockReturnValue([false, null]);
    const { result, rerender } = await renderHook(() => useAppFonts());

    expect(result.current).toBe(false);
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();

    mockUseFonts.mockReturnValue([true, null]);
    await rerender({});

    expect(result.current).toBe(true);
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);

    await rerender({});
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
  });

  it("marks fonts ready, logs the error, and still hides splash screen on load failure", async () => {
    const consoleErrorSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const loadError = new Error("offline font failure");
    mockUseFonts.mockReturnValue([false, loadError]);

    const { result, rerender } = await renderHook(() => useAppFonts());

    expect(result.current).toBe(true);
    expect(consoleErrorSpy).toHaveBeenCalledWith(
      "Failed to load app fonts:",
      loadError,
    );
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);

    await rerender({});
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
  });

  it("swallows SplashScreen.hideAsync rejections without blocking render", async () => {
    (SplashScreen.hideAsync as jest.Mock).mockRejectedValueOnce(
      new Error("splash already hidden"),
    );
    mockUseFonts.mockReturnValue([true, null]);

    const { result } = await renderHook(() => useAppFonts());

    expect(result.current).toBe(true);
    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
  });
});
