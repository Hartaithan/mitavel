import { Z_INDEX } from "@/constants/z-index";
import { useAndroidBackHandler } from "@/hooks/use-android-back-handler";
import { resetAndroidBackStack } from "@/utils/android-back-stack";
import { renderHook } from "@testing-library/react-native";
import { BackHandler, Platform } from "react-native";

type BackHandlerSubscription = ReturnType<typeof BackHandler.addEventListener>;

interface BackHandlerHarness {
  readonly triggerPress: () => boolean | null | undefined;
  readonly addListenerSpy: jest.SpyInstance;
  readonly removeMock: jest.Mock;
}

const setupBackHandlerMock = (): BackHandlerHarness => {
  let activeListener: (() => boolean | null | undefined) | null = null;
  const removeMock = jest.fn(() => {
    activeListener = null;
  });
  const addListenerSpy = jest
    .spyOn(BackHandler, "addEventListener")
    .mockImplementation((_eventName, handler) => {
      activeListener = handler as () => boolean | null | undefined;
      return { remove: removeMock } as BackHandlerSubscription;
    });

  return {
    triggerPress: () => {
      if (!activeListener) return undefined;
      return activeListener();
    },
    addListenerSpy,
    removeMock,
  };
};

const parseZIndexValue = (className: string): number => {
  const bracketMatch = /^z-\[(\d+)\]$/.exec(className);
  if (bracketMatch) return Number(bracketMatch[1]);
  const plainMatch = /^z-(\d+)$/.exec(className);
  if (plainMatch) return Number(plainMatch[1]);
  throw new Error(`Unexpected z-index class: ${className}`);
};

const originalPlatformOs = Platform.OS;

const setPlatformOs = (os: typeof Platform.OS): void => {
  Object.defineProperty(Platform, "OS", {
    configurable: true,
    value: os,
  });
};

afterEach(() => {
  resetAndroidBackStack();
  setPlatformOs(originalPlatformOs);
});

interface BackHandlerHookProps {
  readonly enabled: boolean;
  readonly onDismiss: () => void;
}

describe("useAndroidBackHandler", () => {
  it("dispatches stacked sheets in strict LIFO order with a single subscription", async () => {
    setPlatformOs("android");
    const back = setupBackHandlerMock();

    const onModalDismiss = jest.fn();
    const onSelectDismiss = jest.fn();
    const onPopoverDismiss = jest.fn();

    const modalHook = await renderHook(
      ({ enabled, onDismiss }: BackHandlerHookProps) =>
        useAndroidBackHandler(enabled, onDismiss),
      { initialProps: { enabled: true, onDismiss: onModalDismiss } },
    );
    const selectHook = await renderHook(
      ({ enabled, onDismiss }: BackHandlerHookProps) =>
        useAndroidBackHandler(enabled, onDismiss),
      { initialProps: { enabled: true, onDismiss: onSelectDismiss } },
    );
    const popoverHook = await renderHook(
      ({ enabled, onDismiss }: BackHandlerHookProps) =>
        useAndroidBackHandler(enabled, onDismiss),
      { initialProps: { enabled: true, onDismiss: onPopoverDismiss } },
    );

    expect(back.addListenerSpy).toHaveBeenCalledTimes(1);
    expect(back.addListenerSpy).toHaveBeenCalledWith(
      "hardwareBackPress",
      expect.any(Function),
    );

    expect(back.triggerPress()).toBe(true);
    expect(onPopoverDismiss).toHaveBeenCalledTimes(1);
    expect(onSelectDismiss).not.toHaveBeenCalled();
    expect(onModalDismiss).not.toHaveBeenCalled();

    await popoverHook.unmount();
    expect(back.removeMock).not.toHaveBeenCalled();

    expect(back.triggerPress()).toBe(true);
    expect(onSelectDismiss).toHaveBeenCalledTimes(1);
    expect(onModalDismiss).not.toHaveBeenCalled();

    await selectHook.unmount();
    expect(back.removeMock).not.toHaveBeenCalled();

    expect(back.triggerPress()).toBe(true);
    expect(onModalDismiss).toHaveBeenCalledTimes(1);

    await modalHook.unmount();
    expect(back.removeMock).toHaveBeenCalledTimes(1);
  });

  it("does not reorder the stack when a lower sheet updates onDismiss", async () => {
    setPlatformOs("android");
    const back = setupBackHandlerMock();

    const firstModalDismiss = jest.fn();
    const updatedModalDismiss = jest.fn();
    const onSelectDismiss = jest.fn();

    const modalHook = await renderHook(
      ({ enabled, onDismiss }: BackHandlerHookProps) =>
        useAndroidBackHandler(enabled, onDismiss),
      { initialProps: { enabled: true, onDismiss: firstModalDismiss } },
    );
    const selectHook = await renderHook(
      ({ enabled, onDismiss }: BackHandlerHookProps) =>
        useAndroidBackHandler(enabled, onDismiss),
      { initialProps: { enabled: true, onDismiss: onSelectDismiss } },
    );

    await modalHook.rerender({ enabled: true, onDismiss: updatedModalDismiss });

    expect(back.triggerPress()).toBe(true);
    expect(onSelectDismiss).toHaveBeenCalledTimes(1);
    expect(firstModalDismiss).not.toHaveBeenCalled();
    expect(updatedModalDismiss).not.toHaveBeenCalled();

    await selectHook.unmount();

    expect(back.triggerPress()).toBe(true);
    expect(updatedModalDismiss).toHaveBeenCalledTimes(1);
    expect(firstModalDismiss).not.toHaveBeenCalled();
  });

  it("removes only the unmounting entry when an intermediate sheet closes", async () => {
    setPlatformOs("android");
    const back = setupBackHandlerMock();

    const onModalDismiss = jest.fn();
    const onSelectDismiss = jest.fn();
    const onPopoverDismiss = jest.fn();

    const modalHook = await renderHook(() =>
      useAndroidBackHandler(true, onModalDismiss),
    );
    const selectHook = await renderHook(() =>
      useAndroidBackHandler(true, onSelectDismiss),
    );
    const popoverHook = await renderHook(() =>
      useAndroidBackHandler(true, onPopoverDismiss),
    );

    await selectHook.unmount();
    expect(back.removeMock).not.toHaveBeenCalled();

    expect(back.triggerPress()).toBe(true);
    expect(onPopoverDismiss).toHaveBeenCalledTimes(1);
    expect(onSelectDismiss).not.toHaveBeenCalled();

    await popoverHook.unmount();
    expect(back.removeMock).not.toHaveBeenCalled();

    expect(back.triggerPress()).toBe(true);
    expect(onModalDismiss).toHaveBeenCalledTimes(1);

    await modalHook.unmount();
    expect(back.removeMock).toHaveBeenCalledTimes(1);
  });

  it("does not register a BackHandler listener on iOS", async () => {
    setPlatformOs("ios");
    const back = setupBackHandlerMock();

    const hook = await renderHook(() => useAndroidBackHandler(true, jest.fn()));

    expect(back.addListenerSpy).not.toHaveBeenCalled();
    await hook.unmount();
    expect(back.removeMock).not.toHaveBeenCalled();
  });
});

describe("Z_INDEX", () => {
  it("defines overlay layers in strictly increasing order", () => {
    const orderedLayers = [
      Z_INDEX.modal,
      Z_INDEX.select,
      Z_INDEX.popover,
      Z_INDEX.alert,
      Z_INDEX.toast,
    ];
    const values = orderedLayers.map(parseZIndexValue);

    for (let i = 1; i < values.length; i += 1) {
      expect(values[i]).toBeGreaterThan(values[i - 1]);
    }
  });
});
