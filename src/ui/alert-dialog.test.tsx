import { Z_INDEX } from "@/constants/z-index";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/ui/alert-dialog";
import { SheetModal, SheetModalContent } from "@/ui/sheet-modal";
import { resetAndroidBackStack } from "@/utils/android-back-stack";
import { fireEvent, render, screen } from "@testing-library/react-native";
import * as React from "react";
import { BackHandler, Platform, Text } from "react-native";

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

interface MockContainerCall {
  readonly className?: string;
}

interface MockOverlayProps {
  readonly className?: string;
  readonly children?: React.ReactNode;
}

interface MockContentProps {
  readonly className?: string;
  readonly style?: unknown;
  readonly children?: React.ReactNode;
}

const mockOverlayCalls: string[] = [];
const mockContainerCalls: MockContainerCall[] = [];
const mockContentProps: MockContentProps[] = [];
let mockOverlayWindowCount = 0;

jest.mock("@rn-primitives/alert-dialog", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const rn = jest.requireActual<typeof import("react-native")>("react-native");

  const Ctx = react.createContext<MockAlertDialogContext | null>(null);

  const useRootContext = (): MockAlertDialogContext => {
    const value = react.useContext(Ctx);
    if (!value) throw new Error("Missing AlertDialogCtx");
    return value;
  };

  const Root = ({
    open: controlledOpen,
    defaultOpen = false,
    onOpenChange,
    children,
  }: MockRootProps) => {
    const [uncontrolledOpen, setUncontrolledOpen] = react.useState(defaultOpen);
    const isControlled = controlledOpen !== undefined;
    const open = isControlled ? controlledOpen : uncontrolledOpen;
    const handleOpenChange = (nextOpen: boolean) => {
      if (!isControlled) setUncontrolledOpen(nextOpen);
      onOpenChange?.(nextOpen);
    };
    return (
      <Ctx.Provider value={{ open, onOpenChange: handleOpenChange }}>
        {children}
      </Ctx.Provider>
    );
  };

  const Portal = ({ children }: { readonly children?: React.ReactNode }) => (
    <>{children}</>
  );

  const Overlay = ({ className, children }: MockOverlayProps) => {
    if (className) mockOverlayCalls.push(className);
    return <rn.View testID="alert-overlay">{children}</rn.View>;
  };

  const Content = ({
    className,
    style,
    children,
    ...props
  }: MockContentProps) => {
    mockContentProps.push({ className, style });
    return (
      <rn.View testID="alert-content" {...props}>
        {children}
      </rn.View>
    );
  };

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

  const Trigger = ({ onPress, children, ...props }: MockPressProps) => {
    const { open, onOpenChange } = useRootContext();
    return (
      <rn.Pressable
        role="button"
        onPress={(ev: unknown) => {
          onOpenChange(!open);
          onPress?.(ev);
        }}
        {...props}
      >
        {children}
      </rn.Pressable>
    );
  };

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

jest.mock("@rn-primitives/dialog", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const rn = jest.requireActual<typeof import("react-native")>("react-native");

  const Ctx = react.createContext<MockAlertDialogContext | null>(null);

  const useRootContext = (): MockAlertDialogContext => {
    const value = react.useContext(Ctx);
    if (!value) throw new Error("Missing DialogCtx");
    return value;
  };

  const Root = ({
    open: controlledOpen,
    defaultOpen = false,
    onOpenChange,
    children,
  }: MockRootProps) => {
    const [uncontrolledOpen, setUncontrolledOpen] = react.useState(defaultOpen);
    const isControlled = controlledOpen !== undefined;
    const open = isControlled ? controlledOpen : uncontrolledOpen;
    const handleOpenChange = (nextOpen: boolean) => {
      if (!isControlled) setUncontrolledOpen(nextOpen);
      onOpenChange?.(nextOpen);
    };
    return (
      <Ctx.Provider value={{ open, onOpenChange: handleOpenChange }}>
        {children}
      </Ctx.Provider>
    );
  };

  const Trigger = (props: Record<string, unknown>) => (
    <rn.Pressable {...props} />
  );
  const Close = (props: Record<string, unknown>) => <rn.Pressable {...props} />;
  const Title = (props: Record<string, unknown>) => <rn.Text {...props} />;
  const Description = (props: Record<string, unknown>) => (
    <rn.Text {...props} />
  );

  return {
    Root,
    Trigger,
    Close,
    Title,
    Description,
    useRootContext,
  };
});

jest.mock("@/ui/bottom-sheet-surface", () => {
  const zIndex = jest.requireActual<typeof import("@/constants/z-index")>(
    "@/constants/z-index",
  );
  const rn = jest.requireActual<typeof import("react-native")>("react-native");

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
    }) => {
      mockOverlayWindowCount += 1;
      return <rn.View testID="native-overlay-window">{children}</rn.View>;
    },
    NativeSheetContainer: ({
      className,
      children,
    }: {
      readonly className?: string;
      readonly children?: React.ReactNode;
    }) => {
      mockContainerCalls.push({ className });
      return <rn.View testID="native-sheet-container">{children}</rn.View>;
    },
    BottomSheetSurfaceContent: ({
      children,
    }: {
      readonly children?: React.ReactNode;
    }) => <rn.View testID="sheet-modal-surface">{children}</rn.View>,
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
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 16, left: 0 }),
}));

jest.mock("react-native-gesture-handler", () => ({
  usePanGesture: () => ({}),
  GestureDetector: ({ children }: { readonly children?: React.ReactNode }) => (
    <>{children}</>
  ),
}));

jest.mock("react-native-reanimated", () => ({
  ReduceMotion: { System: "system" },
  useSharedValue: (v: unknown) => ({ value: v }),
  useAnimatedStyle: (updater: () => Record<string, unknown>) => updater(),
  withSpring: (v: number) => v,
}));

jest.mock("react-native-worklets", () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => {
    fn(...args);
  },
}));

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: React.ReactNode }) => children,
}));

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
}));

jest.mock("lucide-react-native", () => ({
  X: () => null,
}));

const originalPlatformOs = Platform.OS;

const setPlatformOs = (os: typeof Platform.OS): void => {
  Object.defineProperty(Platform, "OS", {
    configurable: true,
    value: os,
  });
};

type BackHandlerSubscription = ReturnType<typeof BackHandler.addEventListener>;

interface BackHandlerHarness {
  readonly triggerPress: () => boolean | null | undefined;
}

const setupBackHandlerMock = (): BackHandlerHarness => {
  const listeners: (() => boolean | null | undefined)[] = [];
  jest
    .spyOn(BackHandler, "addEventListener")
    .mockImplementation((_eventName, handler) => {
      const typed = handler as () => boolean | null | undefined;
      listeners.push(typed);
      return {
        remove: () => {
          const index = listeners.indexOf(typed);
          if (index !== -1) listeners.splice(index, 1);
        },
      } as BackHandlerSubscription;
    });

  return {
    triggerPress: () => {
      const top = listeners[listeners.length - 1];
      if (!top) return undefined;
      return top();
    },
  };
};

interface TestAlertDialogProps {
  readonly open: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly onConfirm?: () => void;
  readonly onCancel?: () => void;
}

const TestAlertDialog = ({
  open,
  onOpenChange,
  onConfirm,
  onCancel,
}: TestAlertDialogProps) => (
  <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent overlayClassName="custom-alert-overlay">
      <AlertDialogHeader>
        <AlertDialogTitle>Delete item?</AlertDialogTitle>
        <AlertDialogDescription>
          This action cannot be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel testID="alert-cancel" onPress={onCancel}>
          <Text>Cancel</Text>
        </AlertDialogCancel>
        <AlertDialogAction
          testID="alert-action"
          variant="destructive"
          onPress={onConfirm}
        >
          <Text>Delete</Text>
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);

beforeEach(() => {
  mockOverlayCalls.length = 0;
  mockContainerCalls.length = 0;
  mockContentProps.length = 0;
  mockOverlayWindowCount = 0;
  resetAndroidBackStack();
});

afterEach(() => {
  resetAndroidBackStack();
  setPlatformOs(originalPlatformOs);
});

describe("AlertDialog (native)", () => {
  it("uses Z_INDEX.alert and renders through NativeOverlayWindow and NativeSheetContainer", async () => {
    await render(<TestAlertDialog open={true} onOpenChange={jest.fn()} />);

    expect(mockOverlayWindowCount).toBe(1);
    expect(mockOverlayCalls[0]).toContain(Z_INDEX.alert);
    expect(mockOverlayCalls[0]).toContain("custom-alert-overlay");
    expect(mockContainerCalls[0]?.className).toBe(Z_INDEX.alert);
    expect(mockContentProps[0]?.style).toEqual([
      { paddingBottom: 16 },
      undefined,
    ]);
    expect(screen.getByTestId("native-overlay-window")).toBeTruthy();
    expect(screen.getByTestId("native-sheet-container")).toBeTruthy();
    expect(screen.getByText("Delete item?")).toBeTruthy();
  });

  it("mounts content per open session", async () => {
    const { rerender } = await render(
      <TestAlertDialog open={false} onOpenChange={jest.fn()} />,
    );

    expect(mockOverlayWindowCount).toBe(0);
    expect(screen.queryByText("Delete item?")).toBeNull();

    await rerender(<TestAlertDialog open={true} onOpenChange={jest.fn()} />);
    expect(mockOverlayWindowCount).toBe(1);
    expect(screen.getByText("Delete item?")).toBeTruthy();

    await rerender(<TestAlertDialog open={false} onOpenChange={jest.fn()} />);
    expect(screen.queryByText("Delete item?")).toBeNull();
  });

  it("triggers AlertDialogAction and AlertDialogCancel callbacks and closes the dialog", async () => {
    const onOpenChange = jest.fn();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();

    await render(
      <TestAlertDialog
        open={true}
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    await fireEvent.press(screen.getByTestId("alert-cancel"));
    expect(onOpenChange).toHaveBeenNthCalledWith(1, false);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId("alert-action"));
    expect(onOpenChange).toHaveBeenNthCalledWith(2, false);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("registers LIFO Android BackHandler above an open SheetModal", async () => {
    setPlatformOs("android");
    const back = setupBackHandlerMock();

    const onSheetRequestClose = jest.fn();
    const onAlertOpenChange = jest.fn();

    const { rerender } = await render(
      <SheetModal open={true} onRequestClose={onSheetRequestClose}>
        <SheetModalContent>
          <Text>Sheet Body</Text>
          <TestAlertDialog open={true} onOpenChange={onAlertOpenChange} />
        </SheetModalContent>
      </SheetModal>,
    );

    expect(back.triggerPress()).toBe(true);
    expect(onAlertOpenChange).toHaveBeenCalledTimes(1);
    expect(onAlertOpenChange).toHaveBeenCalledWith(false);
    expect(onSheetRequestClose).not.toHaveBeenCalled();

    await rerender(
      <SheetModal open={true} onRequestClose={onSheetRequestClose}>
        <SheetModalContent>
          <Text>Sheet Body</Text>
          <TestAlertDialog open={false} onOpenChange={onAlertOpenChange} />
        </SheetModalContent>
      </SheetModal>,
    );

    expect(back.triggerPress()).toBe(true);
    expect(onSheetRequestClose).toHaveBeenCalledTimes(1);
  });
});
