import { ScrollArea } from "@/ui/scroll-area";
import {
  resolveScrollAreaLayout,
  resolveScrollAreaOrientation,
} from "@/ui/scroll-area.shared";
import { ScrollArea as WebScrollArea } from "@/ui/scroll-area.web";
import { Text } from "@/ui/text";
import { render, screen } from "@testing-library/react-native";
import type { ComponentType, ReactNode } from "react";

interface MockRadixProps {
  readonly children?: ReactNode;
  readonly orientation?: string;
  readonly [key: string]: unknown;
}

jest.mock("@radix-ui/react-scroll-area", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const { View: RNView } =
    jest.requireActual<typeof import("react-native")>("react-native");
  const MockView = RNView as unknown as ComponentType<MockRadixProps>;

  return {
    Root: ({ children, ...props }: MockRadixProps) =>
      React.createElement(
        MockView,
        { testID: "radix-scroll-area-root", ...props },
        children,
      ),
    Viewport: ({ children, ...props }: MockRadixProps) =>
      React.createElement(
        MockView,
        { testID: "radix-scroll-area-viewport", ...props },
        children,
      ),
    Scrollbar: ({ children, orientation, ...props }: MockRadixProps) =>
      React.createElement(
        MockView,
        {
          testID: `radix-scroll-area-scrollbar-${String(orientation ?? "")}`,
          orientation,
          ...props,
        },
        children,
      ),
    Thumb: ({ children, ...props }: MockRadixProps) =>
      React.createElement(
        MockView,
        { testID: "radix-scroll-area-thumb", ...props },
        children,
      ),
    Corner: (props: MockRadixProps) =>
      React.createElement(MockView, {
        testID: "radix-scroll-area-corner",
        ...props,
      }),
  };
});

describe("ScrollArea", () => {
  describe("resolveScrollAreaOrientation", () => {
    it("defaults to vertical when neither orientation nor horizontal is set", () => {
      expect(resolveScrollAreaOrientation(undefined, undefined)).toBe(
        "vertical",
      );
      expect(resolveScrollAreaOrientation(undefined, false)).toBe("vertical");
    });

    it("resolves horizontal when horizontal is true and orientation is omitted", () => {
      expect(resolveScrollAreaOrientation(undefined, true)).toBe("horizontal");
    });

    it("gives explicit orientation precedence over horizontal", () => {
      expect(resolveScrollAreaOrientation("vertical", true)).toBe("vertical");
      expect(resolveScrollAreaOrientation("both", true)).toBe("both");
      expect(resolveScrollAreaOrientation("horizontal", false)).toBe(
        "horizontal",
      );
    });
  });

  describe("resolveScrollAreaLayout", () => {
    it("computes axis visibility and corner flags from orientation and indicator props", () => {
      expect(resolveScrollAreaLayout({})).toEqual({
        orientation: "vertical",
        isVertical: true,
        showVertical: true,
        showHorizontal: false,
        showCorner: false,
      });

      expect(resolveScrollAreaLayout({ orientation: "both" })).toEqual({
        orientation: "both",
        isVertical: false,
        showVertical: true,
        showHorizontal: true,
        showCorner: true,
      });

      expect(
        resolveScrollAreaLayout({
          orientation: "both",
          showsVerticalScrollIndicator: false,
        }),
      ).toEqual({
        orientation: "both",
        isVertical: false,
        showVertical: false,
        showHorizontal: true,
        showCorner: false,
      });
    });
  });

  describe("native", () => {
    it("renders ScrollView with default keyboardShouldPersistTaps and forwards shared and nativeProps", async () => {
      await render(
        <ScrollArea
          testID="native-scroll"
          className="flex-1"
          contentContainerClassName="gap-4"
          showsVerticalScrollIndicator={false}
          scrollbarType="always"
          nativeProps={{ bounces: false }}
        >
          <Text>Native content</Text>
        </ScrollArea>,
      );

      const scrollView = screen.getByTestId("native-scroll");
      expect(scrollView.type).toBe("RCTScrollView");
      expect(scrollView.props.keyboardShouldPersistTaps).toBe("handled");
      expect(scrollView.props.bounces).toBe(false);
      expect(scrollView.props.className).toBe("flex-1");
      expect(scrollView.props.contentContainerClassName).toBe("gap-4");
      expect(scrollView.props.showsVerticalScrollIndicator).toBe(false);
      expect(scrollView.props.scrollbarType).toBeUndefined();
      expect(screen.getByText("Native content")).toBeTruthy();
    });

    it("uses default indicator and keyboard props when nativeProps is omitted", async () => {
      await render(
        <ScrollArea testID="native-scroll-defaults">
          <Text>Defaults</Text>
        </ScrollArea>,
      );

      const scrollView = screen.getByTestId("native-scroll-defaults");
      expect(scrollView.props.keyboardShouldPersistTaps).toBe("handled");
      expect(scrollView.props.showsVerticalScrollIndicator).toBe(true);
      expect(scrollView.props.showsHorizontalScrollIndicator).toBe(true);
    });

    it("allows nativeProps.keyboardShouldPersistTaps to override the default", async () => {
      await render(
        <ScrollArea
          testID="native-scroll-override"
          nativeProps={{ keyboardShouldPersistTaps: "always" }}
        >
          <Text>Override</Text>
        </ScrollArea>,
      );

      expect(
        screen.getByTestId("native-scroll-override").props
          .keyboardShouldPersistTaps,
      ).toBe("always");
    });

    it("gives explicit orientation precedence over horizontal on native", async () => {
      await render(
        <ScrollArea
          testID="native-scroll-axis"
          horizontal={true}
          orientation="vertical"
        >
          <Text>Vertical</Text>
        </ScrollArea>,
      );

      expect(screen.getByTestId("native-scroll-axis").props.horizontal).toBe(
        false,
      );
    });
  });

  describe("web", () => {
    it("maps content container props to an inner View, strips nativeProps, and defaults to vertical scroll mode", async () => {
      await render(
        <WebScrollArea
          testID="web-scroll"
          className="max-h-64"
          style={{ maxHeight: 256 }}
          contentContainerClassName="gap-4 px-5"
          contentContainerStyle={{ paddingBottom: 12 }}
          nativeProps={{ bounces: false, keyboardShouldPersistTaps: "always" }}
        >
          <Text>Web content</Text>
        </WebScrollArea>,
      );

      const root = screen.getByTestId("radix-scroll-area-root");
      expect(root.props["data-testid"]).toBe("web-scroll");
      expect(root.props.type).toBe("scroll");
      expect(root.props.className).toContain("relative");
      expect(root.props.className).toContain("min-h-0");
      expect(root.props.className).toContain("overflow-hidden");
      expect(root.props.className).toContain("max-h-64");
      expect(root.props.style).toEqual({ maxHeight: 256 });
      expect(root.props.nativeProps).toBeUndefined();
      expect(root.props.bounces).toBeUndefined();
      expect(root.props.keyboardShouldPersistTaps).toBeUndefined();
      expect(root.props.contentContainerClassName).toBeUndefined();
      expect(root.props.contentContainerStyle).toBeUndefined();
      expect(root.props.horizontal).toBeUndefined();
      expect(root.props.orientation).toBeUndefined();
      expect(root.props.scrollbarType).toBeUndefined();

      const viewport = screen.getByTestId("radix-scroll-area-viewport");
      expect(viewport.props.className).toContain("overscroll-contain");
      expect(viewport.props.className).toContain(
        "mitavel-scroll-area-vertical",
      );
      expect(viewport.props.tabIndex).toBeUndefined();

      const contentWrapper = viewport.children[0];
      expect(contentWrapper).toBeDefined();
      expect(typeof contentWrapper).not.toBe("string");
      if (contentWrapper && typeof contentWrapper !== "string") {
        expect(contentWrapper.props.className).toBe("gap-4 px-5");
        expect(contentWrapper.props.style).toEqual({ paddingBottom: 12 });
      }

      expect(
        screen.getByTestId("radix-scroll-area-scrollbar-vertical"),
      ).toBeTruthy();
      expect(
        screen.queryByTestId("radix-scroll-area-scrollbar-horizontal"),
      ).toBeNull();
      expect(screen.queryByTestId("radix-scroll-area-corner")).toBeNull();
    });

    it("resolves horizontal mode without vertical override class or corner", async () => {
      await render(
        <WebScrollArea horizontal={true}>
          <Text>Horizontal content</Text>
        </WebScrollArea>,
      );

      const viewport = screen.getByTestId("radix-scroll-area-viewport");
      expect(viewport.props.className).not.toContain(
        "mitavel-scroll-area-vertical",
      );
      expect(
        screen.queryByTestId("radix-scroll-area-scrollbar-vertical"),
      ).toBeNull();
      expect(
        screen.getByTestId("radix-scroll-area-scrollbar-horizontal"),
      ).toBeTruthy();
      expect(screen.queryByTestId("radix-scroll-area-corner")).toBeNull();
    });

    it("gives explicit orientation precedence over horizontal on web", async () => {
      await render(
        <WebScrollArea orientation="vertical" horizontal={true}>
          <Text>Precedence content</Text>
        </WebScrollArea>,
      );

      const viewport = screen.getByTestId("radix-scroll-area-viewport");
      expect(viewport.props.className).toContain(
        "mitavel-scroll-area-vertical",
      );
      expect(
        screen.getByTestId("radix-scroll-area-scrollbar-vertical"),
      ).toBeTruthy();
      expect(
        screen.queryByTestId("radix-scroll-area-scrollbar-horizontal"),
      ).toBeNull();
    });

    it("renders both scrollbars and Corner in both orientation without vertical override class", async () => {
      await render(
        <WebScrollArea orientation="both" scrollbarType="always">
          <Text>2D content</Text>
        </WebScrollArea>,
      );

      expect(screen.getByTestId("radix-scroll-area-root").props.type).toBe(
        "always",
      );
      const viewport = screen.getByTestId("radix-scroll-area-viewport");
      expect(viewport.props.className).not.toContain(
        "mitavel-scroll-area-vertical",
      );
      expect(
        screen.getByTestId("radix-scroll-area-scrollbar-vertical"),
      ).toBeTruthy();
      expect(
        screen.getByTestId("radix-scroll-area-scrollbar-horizontal"),
      ).toBeTruthy();
      expect(screen.getByTestId("radix-scroll-area-corner")).toBeTruthy();
    });

    it("omits scrollbars and Corner when indicator visibility flags are false", async () => {
      await render(
        <WebScrollArea orientation="both" showsVerticalScrollIndicator={false}>
          <Text>Hidden vertical</Text>
        </WebScrollArea>,
      );

      expect(
        screen.queryByTestId("radix-scroll-area-scrollbar-vertical"),
      ).toBeNull();
      expect(
        screen.getByTestId("radix-scroll-area-scrollbar-horizontal"),
      ).toBeTruthy();
      expect(screen.queryByTestId("radix-scroll-area-corner")).toBeNull();
    });

    it("omits horizontal scrollbar and Corner when showsHorizontalScrollIndicator is false", async () => {
      await render(
        <WebScrollArea
          orientation="both"
          showsHorizontalScrollIndicator={false}
        >
          <Text>Hidden horizontal</Text>
        </WebScrollArea>,
      );

      expect(
        screen.getByTestId("radix-scroll-area-scrollbar-vertical"),
      ).toBeTruthy();
      expect(
        screen.queryByTestId("radix-scroll-area-scrollbar-horizontal"),
      ).toBeNull();
      expect(screen.queryByTestId("radix-scroll-area-corner")).toBeNull();
    });
  });
});
