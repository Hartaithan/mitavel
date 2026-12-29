import { Z_INDEX } from "@/constants/z-index";
import { useAndroidBackHandler } from "@/hooks/use-android-back-handler";
import { NativeOnlyAnimatedView } from "@/ui/native-only-animated-view";
import { cn } from "@/utils/styles";
import * as DialogPrimitive from "@rn-primitives/dialog";
import * as React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  SlideInDown,
  SlideOutDown,
  type AnimatedStyle,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullWindowOverlay as RNFullWindowOverlay } from "react-native-screens";

type BottomSheetLayer = Exclude<keyof typeof Z_INDEX, "toast">;

const getBottomSheetLayerZIndex = (layer: BottomSheetLayer): string =>
  Z_INDEX[layer];

const sheetBackdropClass = cn("absolute inset-0 bg-black/75");

const bottomSheetSurfaceClass = cn(
  "flex max-h-[88%] w-full flex-col overflow-hidden rounded-t-3xl border border-b-0 border-glass-border bg-popover shadow-lg shadow-black/25",
);

const SHEET_ANIMATION_MS = {
  backdropIn: 200,
  backdropOut: 150,
  contentIn: 220,
  contentOut: 180,
} as const;

const SHEET_BACKDROP_ENTERING = FadeIn.duration(
  SHEET_ANIMATION_MS.backdropIn,
).reduceMotion(ReduceMotion.System);

const SHEET_BACKDROP_EXITING = FadeOut.duration(
  SHEET_ANIMATION_MS.backdropOut,
).reduceMotion(ReduceMotion.System);

const SHEET_CONTENT_ENTERING = SlideInDown.duration(
  SHEET_ANIMATION_MS.contentIn,
).reduceMotion(ReduceMotion.System);

const SHEET_CONTENT_EXITING = SlideOutDown.duration(
  SHEET_ANIMATION_MS.contentOut,
).reduceMotion(ReduceMotion.System);

const GESTURE_ROOT_STYLE: ViewStyle = { flex: 1 };

interface NativeOverlayWindowProps {
  readonly children?: React.ReactNode;
}

const NativeOverlayWindow = ({ children }: NativeOverlayWindowProps) => {
  if (Platform.OS !== "ios") return <>{children}</>;

  return (
    <RNFullWindowOverlay>
      <GestureHandlerRootView style={GESTURE_ROOT_STYLE}>
        {children}
      </GestureHandlerRootView>
    </RNFullWindowOverlay>
  );
};

interface NativeSheetKeyboardFrameProps {
  readonly enabled: boolean;
  readonly children?: React.ReactNode;
}

const NativeSheetKeyboardFrame = ({
  enabled,
  children,
}: NativeSheetKeyboardFrameProps) => {
  if (!enabled) return <>{children}</>;

  return (
    <KeyboardAvoidingView
      behavior="padding"
      className="w-full flex-1 justify-end"
      pointerEvents="box-none"
    >
      {children}
    </KeyboardAvoidingView>
  );
};

interface NativeSheetBodyProps {
  readonly animatedStyle?: StyleProp<AnimatedStyle<ViewStyle>>;
  readonly children?: React.ReactNode;
}

const NativeSheetBody = ({ animatedStyle, children }: NativeSheetBodyProps) => {
  if (!animatedStyle) return <>{children}</>;

  return (
    <Animated.View
      style={animatedStyle}
      className="w-full flex-1 justify-end"
      pointerEvents="box-none"
    >
      {children}
    </Animated.View>
  );
};

interface NativeSheetContainerProps {
  readonly className?: string;
  readonly avoidKeyboard?: boolean;
  readonly animatedStyle?: StyleProp<AnimatedStyle<ViewStyle>>;
  readonly children?: React.ReactNode;
}

const NativeSheetContainer = ({
  className,
  avoidKeyboard = false,
  animatedStyle,
  children,
}: NativeSheetContainerProps) => {
  const needsKeyboardAvoiding = avoidKeyboard && Platform.OS === "ios";

  return (
    <Animated.View
      entering={SHEET_CONTENT_ENTERING}
      exiting={SHEET_CONTENT_EXITING}
      className={cn("absolute inset-0 flex justify-end", className)}
      pointerEvents="box-none"
    >
      <NativeSheetKeyboardFrame enabled={needsKeyboardAvoiding}>
        <NativeSheetBody animatedStyle={animatedStyle}>
          {children}
        </NativeSheetBody>
      </NativeSheetKeyboardFrame>
    </Animated.View>
  );
};

interface BottomSheetSurfaceContentOwnProps {
  readonly layer?: BottomSheetLayer;
  readonly portalHost?: string;
  readonly overlayClassName?: string;
  readonly avoidKeyboard?: boolean;
  readonly animatedStyle?: StyleProp<AnimatedStyle<ViewStyle>>;
}

type BottomSheetSurfaceContentProps = React.ComponentProps<
  typeof DialogPrimitive.Content
> &
  BottomSheetSurfaceContentOwnProps;

const BottomSheetSurfaceContent = ({
  layer = "modal",
  portalHost,
  overlayClassName,
  avoidKeyboard = false,
  animatedStyle,
  className,
  style,
  children,
  ...props
}: BottomSheetSurfaceContentProps) => {
  const insets = useSafeAreaInsets();
  const layerZIndex = getBottomSheetLayerZIndex(layer);

  return (
    <DialogPrimitive.Portal hostName={portalHost}>
      <NativeOverlayWindow>
        <DialogPrimitive.Overlay
          className={cn(sheetBackdropClass, layerZIndex, overlayClassName)}
          asChild
        >
          <NativeOnlyAnimatedView
            entering={SHEET_BACKDROP_ENTERING}
            exiting={SHEET_BACKDROP_EXITING}
            as="Pressable"
          />
        </DialogPrimitive.Overlay>
        <NativeSheetContainer
          className={layerZIndex}
          avoidKeyboard={avoidKeyboard}
          animatedStyle={animatedStyle}
        >
          <DialogPrimitive.Content
            className={cn(bottomSheetSurfaceClass, className)}
            style={[{ paddingBottom: insets.bottom }, style]}
            {...props}
          >
            {children}
          </DialogPrimitive.Content>
        </NativeSheetContainer>
      </NativeOverlayWindow>
    </DialogPrimitive.Portal>
  );
};

interface BottomSheetSurfaceOwnProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onRequestClose?: () => void;
}

type BottomSheetSurfaceProps = BottomSheetSurfaceContentProps &
  BottomSheetSurfaceOwnProps;

const BottomSheetSurface = ({
  open,
  onOpenChange,
  onRequestClose,
  layer,
  portalHost,
  overlayClassName,
  className,
  style,
  avoidKeyboard,
  animatedStyle,
  children,
  ...props
}: BottomSheetSurfaceProps) => {
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && onRequestClose) {
      onRequestClose();
      return;
    }
    onOpenChange(nextOpen);
  };

  useAndroidBackHandler(open, () => handleOpenChange(false));

  return (
    <DialogPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <BottomSheetSurfaceContent
        layer={layer}
        portalHost={portalHost}
        overlayClassName={overlayClassName}
        className={className}
        style={style}
        avoidKeyboard={avoidKeyboard}
        animatedStyle={animatedStyle}
        {...props}
      >
        {children}
      </BottomSheetSurfaceContent>
    </DialogPrimitive.Root>
  );
};

export {
  BottomSheetSurface,
  bottomSheetSurfaceClass,
  BottomSheetSurfaceContent,
  getBottomSheetLayerZIndex,
  NativeOverlayWindow,
  NativeSheetContainer,
  SHEET_BACKDROP_ENTERING,
  SHEET_BACKDROP_EXITING,
  SHEET_CONTENT_ENTERING,
  SHEET_CONTENT_EXITING,
  sheetBackdropClass,
};
