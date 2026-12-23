import { useAndroidBackHandler } from "@/hooks/use-android-back-handler";
import { BottomSheetSurfaceContent } from "@/ui/bottom-sheet-surface";
import {
  SHEET_MODAL_HEADER_CLASS,
  SheetModalBody,
  SheetModalClose,
  SheetModalDescription,
  SheetModalFooter,
  SheetModalRoot,
  SheetModalTitle,
  SheetModalTrigger,
  type SheetModalContentProps,
  type SheetModalHeaderProps,
  type SheetModalProps,
} from "@/ui/sheet-modal.shared";
import {
  beginSheetSwipe,
  cancelSheetSwipe,
  endSheetSwipe,
  INITIAL_SHEET_SWIPE_STATE,
  resetSheetSwipe,
  updateSheetSwipe,
  type SheetSwipeState,
} from "@/utils/sheet-swipe-machine";
import { cn } from "@/utils/styles";
import * as DialogPrimitive from "@rn-primitives/dialog";
import * as React from "react";
import { View } from "react-native";
import {
  GestureDetector,
  usePanGesture,
  type PanGesture,
  type PanGestureConfig,
} from "react-native-gesture-handler";
import {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const SHEET_SPRING_CONFIG = {
  damping: 24,
  stiffness: 280,
  overshootClamping: true,
  reduceMotion: ReduceMotion.System,
} as const;

interface SheetModalRootContextValue {
  readonly hasRequestClose: boolean;
}

const SheetModalRootContext = React.createContext<SheetModalRootContextValue>({
  hasRequestClose: false,
});

interface SheetModalSwipeContextValue {
  readonly translateY: SharedValue<number>;
  readonly swipeState: SharedValue<SheetSwipeState>;
  readonly hasRequestClose: boolean;
  readonly triggerClose: () => void;
}

const SheetModalSwipeContext = React.createContext<
  SheetModalSwipeContextValue | undefined
>(undefined);

const SheetModalBackHandler = () => {
  const { open, onOpenChange } = DialogPrimitive.useRootContext();

  useAndroidBackHandler(open, () => {
    onOpenChange(false);
  });

  return null;
};

const SheetModal = ({
  onRequestClose,
  children,
  ...props
}: SheetModalProps) => (
  <SheetModalRootContext.Provider
    value={{ hasRequestClose: onRequestClose !== undefined }}
  >
    <SheetModalRoot onRequestClose={onRequestClose} {...props}>
      <SheetModalBackHandler />
      {children}
    </SheetModalRoot>
  </SheetModalRootContext.Provider>
);

const createSheetPanGestureConfig = ({
  translateY,
  swipeState,
  hasRequestClose,
  triggerClose,
}: SheetModalSwipeContextValue): PanGestureConfig => ({
  activeOffsetY: 6,
  onActivate: () => {
    "worklet";
    swipeState.value = beginSheetSwipe(swipeState.value);
  },
  onUpdate: (event) => {
    "worklet";
    const next = updateSheetSwipe(swipeState.value, event.translationY);
    swipeState.value = next;
    if (next.phase === "dragging") {
      translateY.value = next.translateY;
    }
  },
  onDeactivate: (event) => {
    "worklet";
    if (event.canceled) {
      const next = cancelSheetSwipe(swipeState.value);
      if (next !== swipeState.value) {
        swipeState.value = next;
        translateY.value = withSpring(0, SHEET_SPRING_CONFIG);
      }
      return;
    }
    const result = endSheetSwipe(
      swipeState.value,
      event.translationY,
      event.velocityY,
    );
    swipeState.value = result.state;
    if (result.shouldRequestClose) {
      scheduleOnRN(triggerClose);
      if (hasRequestClose) {
        translateY.value = withSpring(0, SHEET_SPRING_CONFIG, () => {
          if (swipeState.value.phase === "closing") {
            swipeState.value = resetSheetSwipe();
          }
        });
      }
      return;
    }
    translateY.value = withSpring(0, SHEET_SPRING_CONFIG);
  },
  onFinalize: () => {
    "worklet";
    const next = cancelSheetSwipe(swipeState.value);
    if (next !== swipeState.value) {
      swipeState.value = next;
      translateY.value = withSpring(0, SHEET_SPRING_CONFIG);
    }
  },
});

const useSheetPanGesture = (swipe: SheetModalSwipeContextValue): PanGesture =>
  usePanGesture(createSheetPanGestureConfig(swipe));

interface SheetModalDragHandleProps {
  readonly swipe: SheetModalSwipeContextValue;
}

const SheetModalDragHandle = ({ swipe }: SheetModalDragHandleProps) => {
  const gesture = useSheetPanGesture(swipe);

  return (
    <GestureDetector gesture={gesture}>
      <View aria-hidden={true} className="items-center pt-2.5 pb-1">
        <View className="h-1 w-9 rounded-full bg-border" />
      </View>
    </GestureDetector>
  );
};

const SheetModalOpenContent = ({
  portalHost,
  overlayClassName,
  children,
  ...props
}: SheetModalContentProps) => {
  const { onOpenChange } = DialogPrimitive.useRootContext();
  const { hasRequestClose } = React.useContext(SheetModalRootContext);
  const translateY = useSharedValue(0);
  const swipeState = useSharedValue<SheetSwipeState>(INITIAL_SHEET_SWIPE_STATE);

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const swipe: SheetModalSwipeContextValue = {
    translateY,
    swipeState,
    hasRequestClose,
    triggerClose: () => onOpenChange(false),
  };

  return (
    <BottomSheetSurfaceContent
      layer="modal"
      avoidKeyboard={true}
      animatedStyle={sheetAnimatedStyle}
      portalHost={portalHost}
      overlayClassName={overlayClassName}
      {...props}
    >
      <SheetModalDragHandle swipe={swipe} />
      <SheetModalSwipeContext.Provider value={swipe}>
        {children}
      </SheetModalSwipeContext.Provider>
    </BottomSheetSurfaceContent>
  );
};

const SheetModalContent = (props: SheetModalContentProps) => {
  const { open } = DialogPrimitive.useRootContext();

  if (!open && !props.forceMount) return null;

  return <SheetModalOpenContent {...props} />;
};

interface SheetModalDraggableHeaderProps extends SheetModalHeaderProps {
  readonly swipe: SheetModalSwipeContextValue;
}

const SheetModalDraggableHeader = ({
  swipe,
  className,
  ...props
}: SheetModalDraggableHeaderProps) => {
  const gesture = useSheetPanGesture(swipe);

  return (
    <GestureDetector gesture={gesture}>
      <View
        className={cn(SHEET_MODAL_HEADER_CLASS, "pt-3", className)}
        {...props}
      />
    </GestureDetector>
  );
};

const SheetModalHeader = ({ className, ...props }: SheetModalHeaderProps) => {
  const swipe = React.useContext(SheetModalSwipeContext);

  if (!swipe) {
    return (
      <View
        className={cn(SHEET_MODAL_HEADER_CLASS, "pt-3", className)}
        {...props}
      />
    );
  }

  return (
    <SheetModalDraggableHeader
      swipe={swipe}
      className={className}
      {...props}
    />
  );
};

export {
  SheetModal,
  SheetModalBody,
  SheetModalClose,
  SheetModalContent,
  SheetModalDescription,
  SheetModalFooter,
  SheetModalHeader,
  SheetModalTitle,
  SheetModalTrigger,
};
