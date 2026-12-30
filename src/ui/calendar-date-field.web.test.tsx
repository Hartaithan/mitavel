import {
  CalendarDateField,
  CalendarDateFieldContent,
  CalendarDateFieldTrigger,
  CalendarDateFieldValue,
} from "@/ui/calendar-date-field.web";
import { SheetModal, SheetModalContent } from "@/ui/sheet-modal.web";
import { act, render } from "@testing-library/react-native";
import * as React from "react";

interface MockDomNodeOptions {
  readonly role?: string;
  readonly isPopperWrapper?: boolean;
}

class MockDomNode {
  readonly role: string | null;
  readonly isPopperWrapper: boolean;
  readonly children: MockDomNode[] = [];
  parent: MockDomNode | null = null;
  ownerDocument: MockDocument;

  constructor(ownerDocument: MockDocument, options?: MockDomNodeOptions) {
    this.ownerDocument = ownerDocument;
    this.role = options?.role ?? null;
    this.isPopperWrapper = options?.isPopperWrapper ?? false;
  }

  appendChild(child: MockDomNode): MockDomNode {
    child.parent = this;
    child.ownerDocument = this.ownerDocument;
    this.children.push(child);
    return child;
  }

  contains(target: MockDomNode | null): boolean {
    if (!target) return false;
    let current: MockDomNode | null = target;
    while (current) {
      if (current === this) return true;
      current = current.parent;
    }
    return false;
  }

  closest(selector: string): MockDomNode | null {
    let current: MockDomNode | null = this;
    while (current) {
      if (selector === '[role="dialog"]' && current.role === "dialog") {
        return current;
      }
      if (
        selector === "[data-radix-popper-content-wrapper]" &&
        current.isPopperWrapper
      ) {
        return current;
      }
      current = current.parent;
    }
    return null;
  }
}

class MockDocument {
  readonly body: MockDomNode;
  activeElement: MockDomNode;
  hasPopper = false;

  constructor() {
    this.body = new MockDomNode(this);
    this.activeElement = this.body;
  }

  querySelector(selector: string): MockDomNode | null {
    if (selector === "[data-radix-popper-content-wrapper]" && this.hasPopper) {
      return new MockDomNode(this, { isPopperWrapper: true });
    }
    return null;
  }
}

interface MockPreventableEvent {
  defaultPrevented: boolean;
  preventDefault: () => void;
}

const createPreventableEvent = (): MockPreventableEvent => {
  const event: MockPreventableEvent = {
    defaultPrevented: false,
    preventDefault: () => {
      event.defaultPrevented = true;
    },
  };
  return event;
};

interface MockBlurEvent {
  readonly currentTarget: MockDomNode;
  readonly relatedTarget: MockDomNode | null;
}

interface MockPopoverState {
  open: boolean;
  triggerNode: MockDomNode | null;
  lastBlur: ((event: MockBlurEvent) => void) | undefined;
  lastCloseAutoFocus: ((event: MockPreventableEvent) => void) | undefined;
  lastDialogPointerDownOutside:
    ((event: MockPreventableEvent) => void) | undefined;
}

const mockPopoverState: MockPopoverState = {
  open: false,
  triggerNode: null,
  lastBlur: undefined,
  lastCloseAutoFocus: undefined,
  lastDialogPointerDownOutside: undefined,
};

jest.mock("@/hooks/use-viewport-layout", () => ({
  useViewportLayout: () => ({ isMobile: false }),
}));

jest.mock("@/ui/calendar", () => ({
  Calendar: () => null,
}));

jest.mock("uniwind", () => ({
  withUniwind: (Component: React.ComponentType<unknown>) => Component,
}));

jest.mock("lucide-react-native", () => ({
  Calendar: () => null,
  ChevronDown: () => null,
  ChevronUp: () => null,
  X: () => null,
}));

interface MockDialogContentProps {
  readonly onPointerDownOutside?: (event: MockPreventableEvent) => void;
  readonly children?: React.ReactNode;
}

jest.mock("@rn-primitives/dialog", () => ({
  Root: ({ children }: { readonly children?: React.ReactNode }) => children,
  Portal: ({ children }: { readonly children?: React.ReactNode }) => children,
  Overlay: ({ children }: { readonly children?: React.ReactNode }) => children,
  Content: ({ onPointerDownOutside, children }: MockDialogContentProps) => {
    mockPopoverState.lastDialogPointerDownOutside = onPointerDownOutside;
    return children;
  },
  Trigger: () => null,
  Title: () => null,
  Description: () => null,
  Close: () => null,
}));

interface MockPopoverRootProps {
  readonly open?: boolean;
  readonly children?: React.ReactNode;
}

interface MockPopoverTriggerProps {
  readonly children?: React.ReactElement<{
    readonly ref?: React.Ref<unknown>;
  }>;
}

interface MockPopoverContentProps {
  readonly onBlur?: (event: MockBlurEvent) => void;
  readonly onCloseAutoFocus?: (event: MockPreventableEvent) => void;
  readonly children?: React.ReactNode;
}

const assignMockRef = (
  ref: React.Ref<unknown> | undefined,
  value: unknown,
): void => {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref && typeof ref === "object") {
    (ref as { current: unknown }).current = value;
  }
};

jest.mock("@radix-ui/react-popover", () => {
  const react = jest.requireActual<typeof import("react")>("react");

  const Root = ({ open = false, children }: MockPopoverRootProps) => {
    mockPopoverState.open = open;
    return children;
  };

  const Trigger = ({ children }: MockPopoverTriggerProps) => {
    const childRef = children?.props.ref;
    react.useLayoutEffect(() => {
      assignMockRef(childRef, mockPopoverState.triggerNode);
      return () => assignMockRef(childRef, null);
    }, [childRef]);
    return null;
  };

  const Portal = ({ children }: { readonly children?: React.ReactNode }) =>
    mockPopoverState.open ? children : null;

  const Content = ({
    onBlur,
    onCloseAutoFocus,
    children,
  }: MockPopoverContentProps) => {
    mockPopoverState.lastBlur = onBlur;
    mockPopoverState.lastCloseAutoFocus = onCloseAutoFocus;
    return children;
  };

  return { Root, Trigger, Portal, Content };
});

const originalNode = globalThis.Node;
const originalHTMLElement = globalThis.HTMLElement;
const originalDocument = globalThis.document;

describe("CalendarDateField (web desktop popover)", () => {
  let doc: MockDocument;
  let triggerNode: MockDomNode;
  let contentNode: MockDomNode;

  beforeEach(() => {
    (globalThis as unknown as { Node: unknown }).Node = MockDomNode;
    (globalThis as unknown as { HTMLElement: unknown }).HTMLElement =
      MockDomNode;

    doc = new MockDocument();
    (globalThis as unknown as { document: unknown }).document = doc;

    triggerNode = new MockDomNode(doc);
    const popperWrapper = new MockDomNode(doc, { isPopperWrapper: true });
    contentNode = popperWrapper.appendChild(new MockDomNode(doc));

    mockPopoverState.open = false;
    mockPopoverState.triggerNode = triggerNode;
    mockPopoverState.lastBlur = undefined;
    mockPopoverState.lastCloseAutoFocus = undefined;
    mockPopoverState.lastDialogPointerDownOutside = undefined;
  });

  afterEach(() => {
    (globalThis as unknown as { Node: unknown }).Node = originalNode;
    (globalThis as unknown as { HTMLElement: unknown }).HTMLElement =
      originalHTMLElement;
    (globalThis as unknown as { document: unknown }).document =
      originalDocument;
  });

  it("closes when focus moves to an outside button and preserves focus on that button", async () => {
    const outsideButton = new MockDomNode(doc);
    const onOpenChange = jest.fn();

    await render(
      <CalendarDateField defaultOpen onOpenChange={onOpenChange}>
        <CalendarDateFieldTrigger>
          <CalendarDateFieldValue placeholder="Pick a date" />
        </CalendarDateFieldTrigger>
        <CalendarDateFieldContent />
      </CalendarDateField>,
    );

    doc.activeElement = outsideButton;
    await act(() => {
      mockPopoverState.lastBlur?.({
        currentTarget: contentNode,
        relatedTarget: outsideButton,
      });
    });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);

    const closeFocusEvent = createPreventableEvent();
    mockPopoverState.lastCloseAutoFocus?.(closeFocusEvent);
    expect(closeFocusEvent.defaultPrevented).toBe(true);
  });

  it("closes when focus moves to a sibling control inside the same modal dialog", async () => {
    const modalBackdrop = new MockDomNode(doc);
    const modalDialog = modalBackdrop.appendChild(
      new MockDomNode(doc, { role: "dialog" }),
    );
    const siblingSelect = modalDialog.appendChild(new MockDomNode(doc));
    modalDialog.appendChild(triggerNode);

    const onOpenChange = jest.fn();

    await render(
      <CalendarDateField defaultOpen onOpenChange={onOpenChange}>
        <CalendarDateFieldTrigger>
          <CalendarDateFieldValue placeholder="Pick a date" />
        </CalendarDateFieldTrigger>
        <CalendarDateFieldContent />
      </CalendarDateField>,
    );

    doc.activeElement = siblingSelect;
    await act(() => {
      mockPopoverState.lastBlur?.({
        currentTarget: contentNode,
        relatedTarget: siblingSelect,
      });
    });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);

    const closeFocusEvent = createPreventableEvent();
    mockPopoverState.lastCloseAutoFocus?.(closeFocusEvent);
    expect(closeFocusEvent.defaultPrevented).toBe(true);
  });

  it("defers modal backdrop dismissal to Radix so SheetModal stays open while the popover closes", async () => {
    const modalBackdrop = new MockDomNode(doc);
    const modalDialog = modalBackdrop.appendChild(
      new MockDomNode(doc, { role: "dialog" }),
    );
    modalDialog.appendChild(triggerNode);

    const onCalendarOpenChange = jest.fn();

    await render(
      <SheetModal open>
        <SheetModalContent>
          <CalendarDateField defaultOpen onOpenChange={onCalendarOpenChange}>
            <CalendarDateFieldTrigger>
              <CalendarDateFieldValue placeholder="Pick a date" />
            </CalendarDateFieldTrigger>
            <CalendarDateFieldContent />
          </CalendarDateField>
        </SheetModalContent>
      </SheetModal>,
    );

    // blur to the modal backdrop must not pre-close the popover before click
    await act(() => {
      mockPopoverState.lastBlur?.({
        currentTarget: contentNode,
        relatedTarget: modalBackdrop,
      });
    });
    expect(onCalendarOpenChange).not.toHaveBeenCalled();

    // while the popper is open, SheetModal blocks its own outside dismissal
    doc.hasPopper = true;
    const firstBackdropEvent = createPreventableEvent();
    mockPopoverState.lastDialogPointerDownOutside?.(firstBackdropEvent);
    expect(firstBackdropEvent.defaultPrevented).toBe(true);

    // once the popper closes, the next backdrop click dismisses SheetModal normally
    doc.hasPopper = false;
    const secondBackdropEvent = createPreventableEvent();
    mockPopoverState.lastDialogPointerDownOutside?.(secondBackdropEvent);
    expect(secondBackdropEvent.defaultPrevented).toBe(false);
  });

  it("restores focus to the trigger when closing without external focus and ignores internal/trigger blur", async () => {
    const contentChild = contentNode.appendChild(new MockDomNode(doc));
    const triggerChild = triggerNode.appendChild(new MockDomNode(doc));
    const onOpenChange = jest.fn();

    await render(
      <CalendarDateField defaultOpen onOpenChange={onOpenChange}>
        <CalendarDateFieldTrigger>
          <CalendarDateFieldValue placeholder="Pick a date" />
        </CalendarDateFieldTrigger>
        <CalendarDateFieldContent />
      </CalendarDateField>,
    );

    await act(() => {
      mockPopoverState.lastBlur?.({
        currentTarget: contentNode,
        relatedTarget: contentChild,
      });
      mockPopoverState.lastBlur?.({
        currentTarget: contentNode,
        relatedTarget: triggerChild,
      });
      mockPopoverState.lastBlur?.({
        currentTarget: contentNode,
        relatedTarget: null,
      });
    });

    expect(onOpenChange).not.toHaveBeenCalled();

    // closing via date selection or Escape leaves activeElement on body or inside the popper
    doc.activeElement = doc.body;
    const bodyCloseEvent = createPreventableEvent();
    mockPopoverState.lastCloseAutoFocus?.(bodyCloseEvent);
    expect(bodyCloseEvent.defaultPrevented).toBe(false);

    doc.activeElement = contentChild;
    const internalCloseEvent = createPreventableEvent();
    mockPopoverState.lastCloseAutoFocus?.(internalCloseEvent);
    expect(internalCloseEvent.defaultPrevented).toBe(false);
  });
});
