import {
  resolveScrollAreaOrientation,
  type ScrollAreaOrientation,
  type ScrollAreaProps,
} from "@/ui/scroll-area.shared";
import { ScrollView } from "react-native";

// native ScrollView only supports single-axis scrolling; treat "both" as vertical
const resolveNativeHorizontal = (
  orientation: ScrollAreaOrientation | undefined,
  horizontal: boolean | undefined,
): boolean | undefined => {
  if (orientation === undefined) return horizontal;
  return resolveScrollAreaOrientation(orientation, horizontal) === "horizontal";
};

const ScrollArea = ({
  children,
  className,
  style,
  contentContainerClassName,
  contentContainerStyle,
  horizontal,
  showsVerticalScrollIndicator = true,
  showsHorizontalScrollIndicator = true,
  testID,
  orientation,
  scrollbarType: _scrollbarType,
  nativeProps,
}: ScrollAreaProps) => (
  <ScrollView
    {...nativeProps}
    keyboardShouldPersistTaps={
      nativeProps?.keyboardShouldPersistTaps ?? "handled"
    }
    className={className}
    style={style}
    contentContainerClassName={contentContainerClassName}
    contentContainerStyle={contentContainerStyle}
    horizontal={resolveNativeHorizontal(orientation, horizontal)}
    showsVerticalScrollIndicator={showsVerticalScrollIndicator}
    showsHorizontalScrollIndicator={showsHorizontalScrollIndicator}
    testID={testID}
  >
    {children}
  </ScrollView>
);

export type {
  ScrollAreaCommonProps,
  ScrollAreaNativeProps,
  ScrollAreaOrientation,
  ScrollAreaProps,
  ScrollAreaScrollbarType,
} from "@/ui/scroll-area.shared";
export { ScrollArea };
