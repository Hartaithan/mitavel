import type { ScrollViewProps } from "react-native";

type ScrollAreaOrientation = "vertical" | "horizontal" | "both";

type ScrollAreaScrollbarType = "auto" | "always" | "scroll" | "hover";

type ScrollAreaCommonPropKeys =
  | "children"
  | "className"
  | "style"
  | "contentContainerClassName"
  | "contentContainerStyle"
  | "horizontal"
  | "showsVerticalScrollIndicator"
  | "showsHorizontalScrollIndicator"
  | "testID";

type ScrollAreaCommonProps = Pick<ScrollViewProps, ScrollAreaCommonPropKeys>;

type ScrollAreaNativeProps = Omit<ScrollViewProps, keyof ScrollAreaCommonProps>;

interface ScrollAreaProps extends ScrollAreaCommonProps {
  readonly orientation?: ScrollAreaOrientation;
  readonly scrollbarType?: ScrollAreaScrollbarType;
  readonly nativeProps?: ScrollAreaNativeProps;
}

interface ScrollAreaLayoutInput {
  readonly orientation?: ScrollAreaOrientation;
  readonly horizontal?: boolean;
  readonly showsVerticalScrollIndicator?: boolean;
  readonly showsHorizontalScrollIndicator?: boolean;
}

interface ScrollAreaLayout {
  readonly orientation: ScrollAreaOrientation;
  readonly isVertical: boolean;
  readonly showVertical: boolean;
  readonly showHorizontal: boolean;
  readonly showCorner: boolean;
}

const resolveScrollAreaOrientation = (
  orientation?: ScrollAreaOrientation,
  horizontal?: boolean,
): ScrollAreaOrientation =>
  orientation ?? (horizontal ? "horizontal" : "vertical");

const hasVerticalAxis = (orientation: ScrollAreaOrientation): boolean =>
  orientation === "vertical" || orientation === "both";

const hasHorizontalAxis = (orientation: ScrollAreaOrientation): boolean =>
  orientation === "horizontal" || orientation === "both";

const resolveScrollAreaLayout = ({
  orientation,
  horizontal,
  showsVerticalScrollIndicator = true,
  showsHorizontalScrollIndicator = true,
}: ScrollAreaLayoutInput): ScrollAreaLayout => {
  const resolved = resolveScrollAreaOrientation(orientation, horizontal);
  const showVertical =
    hasVerticalAxis(resolved) && showsVerticalScrollIndicator;
  const showHorizontal =
    hasHorizontalAxis(resolved) && showsHorizontalScrollIndicator;

  return {
    orientation: resolved,
    isVertical: resolved === "vertical",
    showVertical,
    showHorizontal,
    showCorner: showVertical && showHorizontal,
  };
};

export {
  resolveScrollAreaLayout,
  resolveScrollAreaOrientation,
  type ScrollAreaCommonProps,
  type ScrollAreaLayout,
  type ScrollAreaLayoutInput,
  type ScrollAreaNativeProps,
  type ScrollAreaOrientation,
  type ScrollAreaProps,
  type ScrollAreaScrollbarType,
};
