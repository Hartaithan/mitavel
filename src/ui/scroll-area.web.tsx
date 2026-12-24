import {
  resolveScrollAreaLayout,
  type ScrollAreaOrientation,
  type ScrollAreaProps,
} from "@/ui/scroll-area.shared";
import { cn } from "@/utils/styles";
import * as ScrollAreaPrimitive from "@radix-ui/react-scroll-area";
import type * as React from "react";
import { StyleSheet, View } from "react-native";

type ScrollBarOrientation = Exclude<ScrollAreaOrientation, "both">;

interface ScrollAreaBarProps {
  readonly orientation: ScrollBarOrientation;
}

const SCROLLBAR_ORIENTATION_CLASS: Record<ScrollBarOrientation, string> = {
  vertical: "h-full w-2 border-l border-l-transparent p-px",
  horizontal: "h-2 flex-col border-t border-t-transparent p-px",
};

const ScrollAreaBar = ({ orientation }: ScrollAreaBarProps) => (
  <ScrollAreaPrimitive.Scrollbar
    orientation={orientation}
    className={cn(
      "flex touch-none transition-colors select-none",
      SCROLLBAR_ORIENTATION_CLASS[orientation],
    )}
  >
    <ScrollAreaPrimitive.Thumb className="relative flex-1 rounded-full bg-scrollbar-thumb transition-colors hover:bg-scrollbar-thumb-hover" />
  </ScrollAreaPrimitive.Scrollbar>
);

interface ScrollAreaViewportProps {
  readonly isVertical: boolean;
  readonly contentContainerClassName?: ScrollAreaProps["contentContainerClassName"];
  readonly contentContainerStyle?: ScrollAreaProps["contentContainerStyle"];
  readonly children?: ScrollAreaProps["children"];
}

const ScrollAreaViewport = ({
  isVertical,
  contentContainerClassName,
  contentContainerStyle,
  children,
}: ScrollAreaViewportProps) => (
  <ScrollAreaPrimitive.Viewport
    className={cn(
      "min-h-0 flex-1 overscroll-contain rounded-[inherit]",
      isVertical && "mitavel-scroll-area-vertical",
    )}
  >
    <View className={contentContainerClassName} style={contentContainerStyle}>
      {children}
    </View>
  </ScrollAreaPrimitive.Viewport>
);

type ScrollAreaRootStyle = React.ComponentProps<
  typeof ScrollAreaPrimitive.Root
>["style"];

const toScrollAreaRootStyle = (
  style: ScrollAreaProps["style"],
): ScrollAreaRootStyle => {
  if (!style) return undefined;
  return StyleSheet.flatten(style) as ScrollAreaRootStyle;
};

const ScrollArea = ({
  children,
  className,
  style,
  contentContainerClassName,
  contentContainerStyle,
  horizontal,
  orientation,
  scrollbarType = "scroll",
  showsVerticalScrollIndicator = true,
  showsHorizontalScrollIndicator = true,
  testID,
  nativeProps: _nativeProps,
}: ScrollAreaProps) => {
  const layout = resolveScrollAreaLayout({
    orientation,
    horizontal,
    showsVerticalScrollIndicator,
    showsHorizontalScrollIndicator,
  });
  return (
    <ScrollAreaPrimitive.Root
      type={scrollbarType}
      data-testid={testID}
      style={toScrollAreaRootStyle(style)}
      className={cn(
        "relative flex min-h-0 flex-col overflow-hidden",
        className,
      )}
    >
      <ScrollAreaViewport
        isVertical={layout.isVertical}
        contentContainerClassName={contentContainerClassName}
        contentContainerStyle={contentContainerStyle}
      >
        {children}
      </ScrollAreaViewport>
      {layout.showVertical && <ScrollAreaBar orientation="vertical" />}
      {layout.showHorizontal && <ScrollAreaBar orientation="horizontal" />}
      {layout.showCorner && <ScrollAreaPrimitive.Corner />}
    </ScrollAreaPrimitive.Root>
  );
};

export type {
  ScrollAreaCommonProps,
  ScrollAreaNativeProps,
  ScrollAreaOrientation,
  ScrollAreaProps,
  ScrollAreaScrollbarType,
} from "@/ui/scroll-area.shared";
export { ScrollArea };
