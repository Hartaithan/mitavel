import { useAndroidBackHandler } from "@/hooks/use-android-back-handler";
import {
  AlertDialogDescription,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
  SharedAlertDialogAction,
  SharedAlertDialogCancel,
  type AlertDialogActionProps,
  type AlertDialogCancelProps,
  type AlertDialogContentProps,
  type AlertDialogFooterProps,
  type AlertDialogHeaderProps,
  type AlertDialogOverlayProps,
  type AlertDialogProps,
} from "@/ui/alert-dialog.shared";
import {
  bottomSheetSurfaceClass,
  getBottomSheetLayerZIndex,
  NativeOverlayWindow,
  NativeSheetContainer,
  SHEET_BACKDROP_ENTERING,
  SHEET_BACKDROP_EXITING,
  sheetBackdropClass,
} from "@/ui/bottom-sheet-surface";
import { NativeOnlyAnimatedView } from "@/ui/native-only-animated-view";
import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import * as AlertDialogPrimitive from "@rn-primitives/alert-dialog";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const AlertDialogBackHandler = () => {
  const { open, onOpenChange } = AlertDialogPrimitive.useRootContext();

  useAndroidBackHandler(open, () => {
    onOpenChange(false);
  });

  return null;
};

const AlertDialog = ({ children, ...props }: AlertDialogProps) => (
  <AlertDialogPrimitive.Root {...props}>
    <AlertDialogBackHandler />
    {children}
  </AlertDialogPrimitive.Root>
);

const AlertDialogOverlay = ({
  className,
  ...props
}: AlertDialogOverlayProps) => (
  <AlertDialogPrimitive.Overlay
    className={cn(
      sheetBackdropClass,
      getBottomSheetLayerZIndex("alert"),
      className,
    )}
    {...props}
    asChild
  >
    <NativeOnlyAnimatedView
      entering={SHEET_BACKDROP_ENTERING}
      exiting={SHEET_BACKDROP_EXITING}
      as="Pressable"
    />
  </AlertDialogPrimitive.Overlay>
);

const AlertDialogOpenContent = ({
  className,
  portalHost,
  overlayClassName,
  style,
  children,
  ...props
}: AlertDialogContentProps) => {
  const insets = useSafeAreaInsets();
  const layerZIndex = getBottomSheetLayerZIndex("alert");

  return (
    <AlertDialogPortal hostName={portalHost}>
      <NativeOverlayWindow>
        <AlertDialogOverlay className={overlayClassName} />
        <NativeSheetContainer className={layerZIndex}>
          <AlertDialogPrimitive.Content
            className={cn(bottomSheetSurfaceClass, className)}
            style={[{ paddingBottom: insets.bottom }, style]}
            {...props}
          >
            <View className="gap-4 px-5 pt-5 pb-5">{children}</View>
          </AlertDialogPrimitive.Content>
        </NativeSheetContainer>
      </NativeOverlayWindow>
    </AlertDialogPortal>
  );
};

const AlertDialogContent = (props: AlertDialogContentProps) => {
  const { open } = AlertDialogPrimitive.useRootContext();

  if (!open && !props.forceMount) return null;

  return <AlertDialogOpenContent {...props} />;
};

const AlertDialogHeader = ({ className, ...props }: AlertDialogHeaderProps) => (
  <TextClassContext.Provider value="text-left">
    <View className={cn("flex flex-col gap-1.5", className)} {...props} />
  </TextClassContext.Provider>
);

const AlertDialogFooter = ({ className, ...props }: AlertDialogFooterProps) => (
  <View className={cn("flex flex-col-reverse gap-2.5", className)} {...props} />
);

const alertButtonLayout = cn("min-h-12 w-full");

const AlertDialogAction = (props: AlertDialogActionProps) => (
  <SharedAlertDialogAction responsiveClassName={alertButtonLayout} {...props} />
);

const AlertDialogCancel = (props: AlertDialogCancelProps) => (
  <SharedAlertDialogCancel responsiveClassName={alertButtonLayout} {...props} />
);

export {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
};
