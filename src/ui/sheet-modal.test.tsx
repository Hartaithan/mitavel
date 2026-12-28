import type { ScrollAreaProps } from "@/ui/scroll-area";
import {
  SheetModal,
  SheetModalBody,
  SheetModalClose,
  SheetModalContent,
  SheetModalDescription,
  SheetModalFooter,
  SheetModalHeader,
  SheetModalTitle,
} from "@/ui/sheet-modal";
import { resolveSheetModalOpenChange } from "@/ui/sheet-modal.shared";
import { resetAndroidBackStack } from "@/utils/android-back-stack";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as React from "react";
import { BackHandler, Platform, Text } from "react-native";

interface MockPanGestureEvent {
  readonly translationY: number;
  readonly velocityY: number;
}

interface MockPanGestureEndEvent extends MockPanGestureEvent {
  readonly canceled: boolean;
}

interface MockPanGestureConfig {
  readonly activeOffsetY?: number | [number, number];
  readonly onActivate?: () => void;
  readonly onUpdate?: (event: MockPanGestureEvent) => void;
  readonly onDeactivate?: (event: MockPanGestureEndEvent) => void;
  readonly onFinalize?: (event: MockPanGestureEndEvent) => void;
}

interface MockPanGesture {
  readonly id: number;
  config: MockPanGestureConfig;
}

type MockDetectorRole = "drag-handle" | "header";

interface MockDetectorBinding {
  readonly role: MockDetectorRole;
  readonly gesture: MockPanGesture;
}

interface MockBottomSheetSurfaceCall {
  readonly layer?: string;
  readonly avoidKeyboard?: boolean;
  readonly portalHost?: string;
  readonly overlayClassName?: string;
  readonly animatedStyle?: unknown;
}

interface MockBottomSheetSurfaceProps extends MockBottomSheetSurfaceCall {
  readonly children?: React.ReactNode;
}

interface MockGestureDetectorProps {
  readonly gesture: MockPanGesture;
  readonly children?: React.ReactNode;
}

interface MockSharedValue<T> {
  value: T;
}

const mockSurfaceCalls: MockBottomSheetSurfaceCall[] = [];
const mockScrollAreaCalls: ScrollAreaProps[] = [];
const mockDetectorBindings: MockDetectorBinding[] = [];
const mockSpringCallbacks: ((finished?: boolean) => void)[] = [];
let mockGestureSeq = 0;

interface MockDialogContext {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

interface MockDialogRootProps {
  readonly open?: boolean;
  readonly defaultOpen?: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly children?: React.ReactNode;
}

interface MockDialogPressProps {
  readonly onPress?: (event: unknown) => void;
  readonly disabled?: boolean;
  readonly children?: React.ReactNode;
}

jest.mock("@rn-primitives/dialog", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const rn = jest.requireActual<typeof import("react-native")>("react-native");

  const Ctx = react.createContext<MockDialogContext | null>(null);

  const useRootContext = (): MockDialogContext => {
    const value = react.useContext(Ctx);
    if (!value) throw new Error("Missing DialogCtx");
    return value;
  };

  const Root = ({
    open: controlledOpen,
    defaultOpen = false,
    onOpenChange,
    children,
  }: MockDialogRootProps) => {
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

  const Trigger = ({ onPress, children, ...props }: MockDialogPressProps) => {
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

  const Close = ({
    onPress,
    disabled,
    children,
    ...props
  }: MockDialogPressProps) => {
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

  const Title = (props: Record<string, unknown>) => (
    <rn.Text role="heading" {...props} />
  );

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

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: React.ReactNode }) => children,
}));

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
}));

jest.mock("@/ui/scroll-area", () => {
  const actual =
    jest.requireActual<typeof import("@/ui/scroll-area")>("@/ui/scroll-area");

  return {
    ...actual,
    ScrollArea: (props: ScrollAreaProps) => {
      mockScrollAreaCalls.push(props);
      return actual.ScrollArea(props);
    },
  };
});

jest.mock("@/ui/bottom-sheet-surface", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  const dialog = jest.requireMock<typeof import("@rn-primitives/dialog")>(
    "@rn-primitives/dialog",
  );

  return {
    BottomSheetSurfaceContent: ({
      layer,
      avoidKeyboard,
      portalHost,
      overlayClassName,
      animatedStyle,
      children,
    }: MockBottomSheetSurfaceProps) => {
      const { open, onOpenChange } = dialog.useRootContext();
      mockSurfaceCalls.push({
        layer,
        avoidKeyboard,
        portalHost,
        overlayClassName,
        animatedStyle,
      });
      if (!open) return null;
      return (
        <rn.View testID="mock-bottom-sheet-surface">
          <rn.Pressable
            testID="sheet-backdrop"
            onPress={() => onOpenChange(false)}
          />
          {children}
        </rn.View>
      );
    },
  };
});

jest.mock("react-native-gesture-handler", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const rn = jest.requireActual<typeof import("react-native")>("react-native");

  return {
    usePanGesture: (config: MockPanGestureConfig): MockPanGesture => {
      const gestureRef = react.useRef<MockPanGesture | null>(null);
      if (!gestureRef.current) {
        mockGestureSeq += 1;
        gestureRef.current = { id: mockGestureSeq, config };
      } else {
        gestureRef.current.config = config;
      }
      return gestureRef.current;
    },
    GestureDetector: ({ gesture, children }: MockGestureDetectorProps) => {
      const isDragHandle =
        react.isValidElement<{ readonly "aria-hidden"?: boolean }>(children) &&
        children.props["aria-hidden"] === true;
      mockDetectorBindings.push({
        role: isDragHandle ? "drag-handle" : "header",
        gesture,
      });
      return <rn.View testID="gesture-detector">{children}</rn.View>;
    },
  };
});

jest.mock("react-native-reanimated", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  return {
    ReduceMotion: { System: "system" },
    useSharedValue: <T,>(initialValue: T): MockSharedValue<T> =>
      react.useRef<MockSharedValue<T>>({ value: initialValue }).current,
    useAnimatedStyle: (updater: () => Record<string, unknown>) => updater(),
    withSpring: (
      toValue: number,
      _config?: unknown,
      callback?: (finished?: boolean) => void,
    ) => {
      if (callback) mockSpringCallbacks.push(callback);
      return toValue;
    },
  };
});

jest.mock("react-native-worklets", () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => {
    fn(...args);
  },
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

interface TestSheetModalProps {
  readonly open: boolean;
  readonly onOpenChange?: (open: boolean) => void;
  readonly onRequestClose?: () => void;
}

const TestSheetModal = ({
  open,
  onOpenChange,
  onRequestClose,
}: TestSheetModalProps) => (
  <SheetModal
    open={open}
    onOpenChange={onOpenChange}
    onRequestClose={onRequestClose}
  >
    <SheetModalContent
      portalHost="modal-host"
      overlayClassName="custom-overlay"
    >
      <SheetModalHeader>
        <SheetModalTitle>Edit Instrument</SheetModalTitle>
        <SheetModalDescription>Adjust schedule details</SheetModalDescription>
        <SheetModalClose testID="close-button" />
      </SheetModalHeader>
      <SheetModalBody testID="sheet-body">
        <Text>Body Content</Text>
      </SheetModalBody>
      <SheetModalFooter>
        <Text>Footer Content</Text>
      </SheetModalFooter>
    </SheetModalContent>
  </SheetModal>
);

const getDetectorGestureByRole = (role: MockDetectorRole): MockPanGesture => {
  const matching = mockDetectorBindings.filter((item) => item.role === role);
  const latest = matching[matching.length - 1];
  if (!latest) throw new Error(`Missing GestureDetector for role: ${role}`);
  return latest.gesture;
};

beforeEach(() => {
  mockSurfaceCalls.length = 0;
  mockScrollAreaCalls.length = 0;
  mockDetectorBindings.length = 0;
  mockSpringCallbacks.length = 0;
  mockGestureSeq = 0;
  resetAndroidBackStack();
});

afterEach(() => {
  resetAndroidBackStack();
  setPlatformOs(originalPlatformOs);
});

describe("resolveSheetModalOpenChange", () => {
  it("routes close through onRequestClose without calling onOpenChange when provided", () => {
    const onOpenChange = jest.fn();
    const onRequestClose = jest.fn();

    resolveSheetModalOpenChange(false, { onOpenChange, onRequestClose });

    expect(onRequestClose).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("calls onOpenChange(false) when onRequestClose is omitted", () => {
    const onOpenChange = jest.fn();

    resolveSheetModalOpenChange(false, { onOpenChange });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("calls onOpenChange(true) and skips onRequestClose when opening", () => {
    const onOpenChange = jest.fn();
    const onRequestClose = jest.fn();

    resolveSheetModalOpenChange(true, { onOpenChange, onRequestClose });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(onRequestClose).not.toHaveBeenCalled();
  });

  it("does not throw when neither handler is provided", () => {
    expect(() => resolveSheetModalOpenChange(false, {})).not.toThrow();
    expect(() => resolveSheetModalOpenChange(true, {})).not.toThrow();
  });
});

describe("SheetModal (native)", () => {
  it("composes BottomSheetSurfaceContent with layer='modal' and avoidKeyboard=true", async () => {
    await render(<TestSheetModal open={true} onOpenChange={jest.fn()} />);

    expect(mockSurfaceCalls.length).toBeGreaterThan(0);
    const lastCall = mockSurfaceCalls[mockSurfaceCalls.length - 1];
    expect(lastCall.layer).toBe("modal");
    expect(lastCall.avoidKeyboard).toBe(true);
    expect(lastCall.portalHost).toBe("modal-host");
    expect(lastCall.overlayClassName).toBe("custom-overlay");
    expect(lastCall.animatedStyle).toBeDefined();
  });

  it("intercepts backdrop dismissal via onRequestClose without calling onOpenChange", async () => {
    const onOpenChange = jest.fn();
    const onRequestClose = jest.fn();

    await render(
      <TestSheetModal
        open={true}
        onOpenChange={onOpenChange}
        onRequestClose={onRequestClose}
      />,
    );

    await fireEvent.press(screen.getByTestId("sheet-backdrop"));
    await fireEvent.press(screen.getByTestId("close-button"));

    expect(onRequestClose).toHaveBeenCalledTimes(2);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByText("Edit Instrument")).toBeTruthy();
  });

  it("calls onOpenChange(false) on backdrop dismissal when onRequestClose is omitted", async () => {
    const onOpenChange = jest.fn();

    await render(<TestSheetModal open={true} onOpenChange={onOpenChange} />);

    await fireEvent.press(screen.getByTestId("sheet-backdrop"));

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("registers LIFO Android back handler when open and routes Android Back through onRequestClose", async () => {
    setPlatformOs("android");
    const back = setupBackHandlerMock();

    const firstOnRequestClose = jest.fn();
    const secondOnRequestClose = jest.fn();

    await render(
      <>
        <TestSheetModal open={true} onRequestClose={firstOnRequestClose} />
        <TestSheetModal open={true} onRequestClose={secondOnRequestClose} />
      </>,
    );

    expect(back.triggerPress()).toBe(true);
    expect(secondOnRequestClose).toHaveBeenCalledTimes(1);
    expect(firstOnRequestClose).not.toHaveBeenCalled();
  });

  it("attaches distinct GestureDetectors to drag handle and SheetModalHeader, never SheetModalBody", async () => {
    await render(<TestSheetModal open={true} onOpenChange={jest.fn()} />);

    const detectors = screen.getAllByTestId("gesture-detector");
    expect(detectors).toHaveLength(2);

    const dragHandleGesture = getDetectorGestureByRole("drag-handle");
    const headerGesture = getDetectorGestureByRole("header");
    expect(dragHandleGesture).not.toBe(headerGesture);
    expect(dragHandleGesture.config.activeOffsetY).toBe(6);
    expect(headerGesture.config.activeOffsetY).toBe(6);

    const body = screen.getByTestId("sheet-body");
    let current = body.parent;
    while (current) {
      expect(current.props.testID).not.toBe("gesture-detector");
      current = current.parent;
    }
  });

  it("invokes onRequestClose once when pan gesture exceeds dismiss threshold without double-triggering", async () => {
    const onRequestClose = jest.fn();
    const onOpenChange = jest.fn();

    await render(
      <TestSheetModal
        open={true}
        onOpenChange={onOpenChange}
        onRequestClose={onRequestClose}
      />,
    );

    const headerGesture = getDetectorGestureByRole("header");

    await act(() => {
      headerGesture.config.onActivate?.();
      headerGesture.config.onUpdate?.({ translationY: 110, velocityY: 200 });
      headerGesture.config.onDeactivate?.({
        translationY: 110,
        velocityY: 200,
        canceled: false,
      });
      headerGesture.config.onDeactivate?.({
        translationY: 120,
        velocityY: 300,
        canceled: false,
      });
      headerGesture.config.onFinalize?.({
        translationY: 120,
        velocityY: 300,
        canceled: false,
      });
    });

    expect(onRequestClose).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(mockSpringCallbacks).toHaveLength(1);

    await act(() => {
      mockSpringCallbacks.forEach((cb) => cb(true));
      headerGesture.config.onActivate?.();
      headerGesture.config.onUpdate?.({ translationY: 15, velocityY: 950 });
      headerGesture.config.onDeactivate?.({
        translationY: 15,
        velocityY: 950,
        canceled: false,
      });
    });

    expect(onRequestClose).toHaveBeenCalledTimes(2);
  });

  it("does not dismiss when pan gesture ends below threshold, is canceled, or finalizes mid-drag", async () => {
    const onRequestClose = jest.fn();

    await render(
      <TestSheetModal open={true} onRequestClose={onRequestClose} />,
    );

    const dragHandleGesture = getDetectorGestureByRole("drag-handle");

    await act(() => {
      dragHandleGesture.config.onActivate?.();
      dragHandleGesture.config.onUpdate?.({
        translationY: 60,
        velocityY: 200,
      });
      dragHandleGesture.config.onDeactivate?.({
        translationY: 60,
        velocityY: 200,
        canceled: false,
      });
    });

    await act(() => {
      dragHandleGesture.config.onActivate?.();
      dragHandleGesture.config.onUpdate?.({
        translationY: 120,
        velocityY: 1000,
      });
      dragHandleGesture.config.onDeactivate?.({
        translationY: 120,
        velocityY: 1000,
        canceled: true,
      });
    });

    await act(() => {
      dragHandleGesture.config.onActivate?.();
      dragHandleGesture.config.onUpdate?.({
        translationY: 100,
        velocityY: 300,
      });
      dragHandleGesture.config.onFinalize?.({
        translationY: 100,
        velocityY: 300,
        canceled: true,
      });
    });

    expect(onRequestClose).not.toHaveBeenCalled();
  });

  it("attaches GestureDetector to SheetModalHeader even when nested inside a wrapper component", async () => {
    const CustomHeaderWrapper = () => (
      <SheetModalHeader>
        <SheetModalTitle>Nested Title</SheetModalTitle>
      </SheetModalHeader>
    );

    await render(
      <SheetModal open={true} onOpenChange={jest.fn()}>
        <SheetModalContent>
          <CustomHeaderWrapper />
        </SheetModalContent>
      </SheetModal>,
    );

    expect(screen.getByText("Nested Title")).toBeTruthy();
    expect(screen.getAllByTestId("gesture-detector")).toHaveLength(2);
    expect(getDetectorGestureByRole("drag-handle")).not.toBe(
      getDetectorGestureByRole("header"),
    );
  });

  it("calls onOpenChange(false) on pan dismiss when onRequestClose is omitted without springing back", async () => {
    const onOpenChange = jest.fn();

    await render(<TestSheetModal open={true} onOpenChange={onOpenChange} />);

    const headerGesture = getDetectorGestureByRole("header");

    await act(() => {
      headerGesture.config.onActivate?.();
      headerGesture.config.onUpdate?.({ translationY: 100, velocityY: 100 });
      headerGesture.config.onDeactivate?.({
        translationY: 100,
        velocityY: 100,
        canceled: false,
      });
      headerGesture.config.onDeactivate?.({
        translationY: 120,
        velocityY: 200,
        canceled: false,
      });
    });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mockSpringCallbacks).toHaveLength(0);
  });

  it("mounts content per open session so closing and reopening resets swipe state cleanly", async () => {
    const onOpenChange = jest.fn();

    const { rerender } = await render(
      <TestSheetModal open={true} onOpenChange={onOpenChange} />,
    );

    const firstHeaderGesture = getDetectorGestureByRole("header");

    await act(() => {
      firstHeaderGesture.config.onActivate?.();
      firstHeaderGesture.config.onUpdate?.({
        translationY: 120,
        velocityY: 150,
      });
      firstHeaderGesture.config.onDeactivate?.({
        translationY: 120,
        velocityY: 150,
        canceled: false,
      });
    });

    expect(onOpenChange).toHaveBeenCalledTimes(1);

    await rerender(<TestSheetModal open={false} onOpenChange={onOpenChange} />);
    expect(screen.queryByText("Edit Instrument")).toBeNull();

    await rerender(<TestSheetModal open={true} onOpenChange={onOpenChange} />);
    expect(screen.getByText("Edit Instrument")).toBeTruthy();

    const reopenedHeaderGesture = getDetectorGestureByRole("header");
    expect(reopenedHeaderGesture).not.toBe(firstHeaderGesture);

    await act(() => {
      reopenedHeaderGesture.config.onActivate?.();
      reopenedHeaderGesture.config.onUpdate?.({
        translationY: 120,
        velocityY: 150,
      });
      reopenedHeaderGesture.config.onDeactivate?.({
        translationY: 120,
        velocityY: 150,
        canceled: false,
      });
    });

    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });
});

describe("SheetModalBody", () => {
  it("renders ScrollArea and forwards contentContainerClassName, testID, and nativeProps", async () => {
    await render(
      <SheetModalBody
        testID="custom-sheet-body"
        className="bg-surface-base"
        contentContainerClassName="gap-4"
        nativeProps={{ bounces: false, keyboardShouldPersistTaps: "always" }}
      >
        <Text>Scrollable Body</Text>
      </SheetModalBody>,
    );

    expect(mockScrollAreaCalls).toHaveLength(1);
    const call = mockScrollAreaCalls[0];
    expect(call.testID).toBe("custom-sheet-body");
    expect(call.className).toContain("min-h-0");
    expect(call.className).toContain("shrink");
    expect(call.className).toContain("bg-surface-base");
    expect(call.contentContainerClassName).toContain("px-5");
    expect(call.contentContainerClassName).toContain("py-4");
    expect(call.contentContainerClassName).toContain("gap-4");
    expect(call.nativeProps).toEqual({
      bounces: false,
      keyboardShouldPersistTaps: "always",
    });

    const scrollView = screen.getByTestId("custom-sheet-body");
    expect(scrollView.props.contentContainerClassName).toContain("px-5");
    expect(scrollView.props.contentContainerClassName).toContain("py-4");
    expect(scrollView.props.contentContainerClassName).toContain("gap-4");
    expect(scrollView.props.bounces).toBe(false);
    expect(scrollView.props.keyboardShouldPersistTaps).toBe("always");
  });

  it("defaults keyboardShouldPersistTaps to handled via ScrollArea when nativeProps is omitted", async () => {
    await render(
      <SheetModalBody testID="default-sheet-body">
        <Text>Default Body</Text>
      </SheetModalBody>,
    );

    expect(mockScrollAreaCalls).toHaveLength(1);
    const scrollView = screen.getByTestId("default-sheet-body");
    expect(scrollView.props.keyboardShouldPersistTaps).toBe("handled");
  });

  it("preserves open session state across parent rerenders and exposes popover sheet header styling", async () => {
    const StatefulInput = () => {
      const [draft, setDraft] = React.useState("12,5");
      return (
        <Text testID="draft-value" onPress={() => setDraft("15,0")}>
          {draft}
        </Text>
      );
    };

    const onRequestClose = jest.fn();
    const { rerender } = await render(
      <SheetModal open={true} onRequestClose={onRequestClose}>
        <SheetModalContent>
          <SheetModalHeader>
            <SheetModalTitle testID="sheet-title">Edit</SheetModalTitle>
            <SheetModalDescription testID="sheet-desc">
              Details
            </SheetModalDescription>
            <SheetModalClose testID="sheet-close" />
          </SheetModalHeader>
          <SheetModalBody testID="sheet-body">
            <StatefulInput />
          </SheetModalBody>
        </SheetModalContent>
      </SheetModal>,
    );

    expect(String(screen.getByTestId("sheet-title").props.className)).toContain(
      "text-[21px]",
    );
    expect(String(screen.getByTestId("sheet-close").props.className)).toContain(
      "bg-glass-control",
    );

    await fireEvent.press(screen.getByTestId("draft-value"));
    expect(screen.getByTestId("draft-value").props.children).toBe("15,0");

    // simulate parent layout/resize rerender while staying open
    await rerender(
      <SheetModal open={true} onRequestClose={onRequestClose}>
        <SheetModalContent>
          <SheetModalHeader>
            <SheetModalTitle testID="sheet-title">Edit</SheetModalTitle>
            <SheetModalDescription testID="sheet-desc">
              Details
            </SheetModalDescription>
            <SheetModalClose testID="sheet-close" />
          </SheetModalHeader>
          <SheetModalBody testID="sheet-body">
            <StatefulInput />
          </SheetModalBody>
        </SheetModalContent>
      </SheetModal>,
    );

    expect(screen.getByTestId("draft-value").props.children).toBe("15,0");
  });
});
