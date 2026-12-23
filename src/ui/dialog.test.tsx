import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/ui/dialog";
import { resetAndroidBackStack } from "@/utils/android-back-stack";
import { fireEvent, render, screen } from "@testing-library/react-native";
import * as React from "react";
import { BackHandler, Platform, Text } from "react-native";

interface MockBottomSheetSurfaceCall {
  readonly layer?: string;
  readonly portalHost?: string;
  readonly overlayClassName?: string;
}

interface MockBottomSheetSurfaceProps extends MockBottomSheetSurfaceCall {
  readonly children?: React.ReactNode;
}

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

const mockSurfaceCalls: MockBottomSheetSurfaceCall[] = [];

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

  const Overlay = (props: Record<string, unknown>) => <rn.View {...props} />;

  return {
    Root,
    Trigger,
    Close,
    Title,
    Description,
    Overlay,
    useRootContext,
  };
});

jest.mock("@rn-primitives/slot", () => ({
  Slot: ({ children }: { readonly children?: React.ReactNode }) => children,
}));

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
}));

jest.mock("@/ui/bottom-sheet-surface", () => {
  const rn = jest.requireActual<typeof import("react-native")>("react-native");
  const dialog = jest.requireMock<typeof import("@rn-primitives/dialog")>(
    "@rn-primitives/dialog",
  );

  return {
    SHEET_BACKDROP_CLASS: "absolute inset-0 bg-black/60",
    BottomSheetSurfaceContent: ({
      layer,
      portalHost,
      overlayClassName,
      children,
    }: MockBottomSheetSurfaceProps) => {
      const { open, onOpenChange } = dialog.useRootContext();
      mockSurfaceCalls.push({ layer, portalHost, overlayClassName });
      if (!open) return null;
      return (
        <rn.View testID="mock-bottom-sheet-surface">
          <rn.Pressable
            testID="dialog-backdrop"
            onPress={() => onOpenChange(false)}
          />
          {children}
        </rn.View>
      );
    },
  };
});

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

interface TestDialogProps {
  readonly open: boolean;
  readonly onOpenChange?: (open: boolean) => void;
}

const TestDialog = ({ open, onOpenChange }: TestDialogProps) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent portalHost="dialog-host" overlayClassName="dialog-overlay">
      <DialogHeader>
        <DialogTitle>Summary</DialogTitle>
        <DialogDescription>Projected cash balance</DialogDescription>
      </DialogHeader>
      <Text>Dialog body</Text>
      <DialogFooter>
        <DialogClose testID="footer-close">
          <Text>Done</Text>
        </DialogClose>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);

beforeEach(() => {
  mockSurfaceCalls.length = 0;
  resetAndroidBackStack();
});

afterEach(() => {
  resetAndroidBackStack();
  setPlatformOs(originalPlatformOs);
});

describe("Dialog (native)", () => {
  it("composes BottomSheetSurfaceContent with layer='modal' and forwards portalHost and overlayClassName", async () => {
    await render(<TestDialog open={true} onOpenChange={jest.fn()} />);

    expect(mockSurfaceCalls).toHaveLength(1);
    expect(mockSurfaceCalls[0]).toEqual({
      layer: "modal",
      portalHost: "dialog-host",
      overlayClassName: "dialog-overlay",
    });
    expect(screen.getByText("Summary")).toBeTruthy();
    expect(screen.getByText("Projected cash balance")).toBeTruthy();
    expect(screen.getByText("Dialog body")).toBeTruthy();
  });

  it("mounts content per open session", async () => {
    const onOpenChange = jest.fn();
    const { rerender } = await render(
      <TestDialog open={false} onOpenChange={onOpenChange} />,
    );

    expect(mockSurfaceCalls).toHaveLength(0);
    expect(screen.queryByText("Summary")).toBeNull();

    await rerender(<TestDialog open={true} onOpenChange={onOpenChange} />);
    expect(mockSurfaceCalls).toHaveLength(1);
    expect(screen.getByText("Summary")).toBeTruthy();

    await rerender(<TestDialog open={false} onOpenChange={onOpenChange} />);
    expect(screen.queryByText("Summary")).toBeNull();
  });

  it("closes via backdrop press and DialogClose", async () => {
    const onOpenChange = jest.fn();
    await render(<TestDialog open={true} onOpenChange={onOpenChange} />);

    await fireEvent.press(screen.getByTestId("dialog-backdrop"));
    await fireEvent.press(screen.getByTestId("footer-close"));

    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange).toHaveBeenNthCalledWith(1, false);
    expect(onOpenChange).toHaveBeenNthCalledWith(2, false);
  });

  it("opens and closes uncontrolled via DialogTrigger and DialogClose", async () => {
    await render(
      <Dialog>
        <DialogTrigger testID="open-trigger">
          <Text>Open</Text>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Uncontrolled Dialog</DialogTitle>
          </DialogHeader>
          <DialogFooter>
            <DialogClose testID="close-trigger">
              <Text>Close</Text>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>,
    );

    expect(screen.queryByText("Uncontrolled Dialog")).toBeNull();

    await fireEvent.press(screen.getByTestId("open-trigger"));
    expect(screen.getByText("Uncontrolled Dialog")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("close-trigger"));
    expect(screen.queryByText("Uncontrolled Dialog")).toBeNull();
  });

  it("registers LIFO Android BackHandler when open", async () => {
    setPlatformOs("android");
    const back = setupBackHandlerMock();

    const firstOnOpenChange = jest.fn();
    const secondOnOpenChange = jest.fn();

    const { rerender } = await render(
      <>
        <TestDialog open={true} onOpenChange={firstOnOpenChange} />
        <TestDialog open={true} onOpenChange={secondOnOpenChange} />
      </>,
    );

    expect(back.triggerPress()).toBe(true);
    expect(secondOnOpenChange).toHaveBeenCalledTimes(1);
    expect(secondOnOpenChange).toHaveBeenCalledWith(false);
    expect(firstOnOpenChange).not.toHaveBeenCalled();

    await rerender(
      <>
        <TestDialog open={true} onOpenChange={firstOnOpenChange} />
        <TestDialog open={false} onOpenChange={secondOnOpenChange} />
      </>,
    );

    expect(back.triggerPress()).toBe(true);
    expect(firstOnOpenChange).toHaveBeenCalledTimes(1);
    expect(firstOnOpenChange).toHaveBeenCalledWith(false);
  });
});
