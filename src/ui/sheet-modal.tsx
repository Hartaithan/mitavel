import { Z_INDEX } from "@/constants/z-index";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { Icon } from "@/ui/icon";
import { NativeOnlyAnimatedView } from "@/ui/native-only-animated-view";
import { cn } from "@/utils/styles";
import * as DialogPrimitive from "@rn-primitives/dialog";
import { X } from "lucide-react-native";
import * as React from "react";
import {
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type StyleProp,
  View,
  type ViewStyle,
} from "react-native";
import { FadeIn, FadeOut, ReduceMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FullWindowOverlay as RNFullWindowOverlay } from "react-native-screens";

const FullWindowOverlay =
  Platform.OS === "ios" ? RNFullWindowOverlay : React.Fragment;

const SheetModalBackHandler = () => {
  const { open, onOpenChange } = DialogPrimitive.useRootContext();

  React.useEffect(() => {
    if (Platform.OS !== "android" || !open) return;

    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onOpenChange(false);
        return true;
      },
    );

    return () => {
      subscription.remove();
    };
  }, [open, onOpenChange]);

  return null;
};

interface SheetModalOwnProps {
  readonly onRequestClose?: () => void;
}

type SheetModalProps = React.ComponentProps<typeof DialogPrimitive.Root> &
  SheetModalOwnProps;

const SheetModal = ({
  onOpenChange,
  onRequestClose,
  children,
  ...props
}: SheetModalProps) => {
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && onRequestClose) {
      onRequestClose();
      return;
    }
    onOpenChange?.(nextOpen);
  };

  return (
    <DialogPrimitive.Root onOpenChange={handleOpenChange} {...props}>
      <SheetModalBackHandler />
      {children}
    </DialogPrimitive.Root>
  );
};

type SheetModalTriggerProps = React.ComponentProps<
  typeof DialogPrimitive.Trigger
>;

const SheetModalTrigger = (props: SheetModalTriggerProps) => (
  <DialogPrimitive.Trigger {...props} />
);

type SheetModalCloseProps = React.ComponentProps<typeof DialogPrimitive.Close>;

const SheetModalClose = ({
  asChild,
  className,
  children,
  ...props
}: SheetModalCloseProps) => {
  if (asChild) {
    return (
      <DialogPrimitive.Close asChild className={className} {...props}>
        {children}
      </DialogPrimitive.Close>
    );
  }

  return (
    <DialogPrimitive.Close
      className={cn(
        "min-h-11 min-w-11 items-center justify-center rounded-full active:bg-secondary/80",
        Platform.select({
          web: "transition-colors outline-none hover:bg-secondary/80 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
        }),
        className,
      )}
      {...props}
    >
      {children ?? (
        <Icon
          as={X}
          aria-hidden={true}
          className="size-5 shrink-0 text-muted-foreground"
        />
      )}
    </DialogPrimitive.Close>
  );
};

interface SheetModalOverlayProps {
  readonly isDesktop: boolean;
  readonly overlayClassName?: string;
  readonly children: React.ReactNode;
}

const SheetModalOverlay = ({
  isDesktop,
  overlayClassName,
  children,
}: SheetModalOverlayProps) => {
  const alignmentClass = isDesktop
    ? "items-center justify-center p-6"
    : "items-stretch justify-end p-0";

  const innerWrapperClass = isDesktop
    ? "w-full items-center justify-center"
    : "w-full flex-1 justify-end";

  return (
    <FullWindowOverlay>
      <DialogPrimitive.Overlay
        className={cn(
          "absolute top-0 right-0 bottom-0 left-0 flex bg-black/60",
          Z_INDEX.modal,
          alignmentClass,
          Platform.select({
            web: "animate-in fade-in-0 fixed cursor-default *:cursor-auto",
          }),
          overlayClassName,
        )}
        asChild={Platform.OS !== "web"}
      >
        <NativeOnlyAnimatedView
          entering={FadeIn.duration(200).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
          as="Pressable"
        >
          <NativeOnlyAnimatedView
            entering={FadeIn.delay(50).reduceMotion(ReduceMotion.System)}
            exiting={FadeOut.duration(150).reduceMotion(ReduceMotion.System)}
            className={innerWrapperClass}
            pointerEvents="box-none"
          >
            {children}
          </NativeOnlyAnimatedView>
        </NativeOnlyAnimatedView>
      </DialogPrimitive.Overlay>
    </FullWindowOverlay>
  );
};

interface SheetModalContentOwnProps {
  readonly portalHost?: string;
  readonly overlayClassName?: string;
}

type SheetModalContentProps = React.ComponentProps<
  typeof DialogPrimitive.Content
> &
  SheetModalContentOwnProps;

const SheetModalContent = ({
  className,
  style,
  portalHost,
  overlayClassName,
  children,
  ...props
}: SheetModalContentProps) => {
  const { isDesktop } = useViewportLayout();
  const insets = useSafeAreaInsets();
  const safeAreaStyle: ViewStyle | undefined = isDesktop
    ? undefined
    : { paddingBottom: insets.bottom };
  const contentStyle: StyleProp<ViewStyle> = safeAreaStyle
    ? [safeAreaStyle, style]
    : style;

  const surfaceClass = isDesktop
    ? "max-w-lg rounded-[24px] border"
    : "rounded-t-[24px] border-t";
  const webAnimationClass = Platform.select({
    web: isDesktop
      ? "animate-in fade-in-0 zoom-in-95 duration-200"
      : "animate-in fade-in-0 slide-in-from-bottom-4 duration-200",
  });

  const content = (
    <DialogPrimitive.Content
      className={cn(
        "flex min-h-0 w-full flex-col overflow-hidden border-border bg-card shadow-lg shadow-black/25",
        Platform.OS === "web" ? "max-h-[88dvh]" : "max-h-[88%]",
        Z_INDEX.modal,
        surfaceClass,
        webAnimationClass,
        className,
      )}
      style={contentStyle}
      {...props}
    >
      {children}
    </DialogPrimitive.Content>
  );

  const needsKeyboardAvoiding = !isDesktop && Platform.OS === "ios";

  return (
    <DialogPrimitive.Portal hostName={portalHost}>
      <SheetModalOverlay
        isDesktop={isDesktop}
        overlayClassName={overlayClassName}
      >
        {needsKeyboardAvoiding ? (
          <KeyboardAvoidingView
            behavior="padding"
            className="w-full flex-1 justify-end"
            pointerEvents="box-none"
          >
            {content}
          </KeyboardAvoidingView>
        ) : (
          content
        )}
      </SheetModalOverlay>
    </DialogPrimitive.Portal>
  );
};

type SheetModalHeaderProps = React.ComponentProps<typeof View>;

const SheetModalHeader = ({ className, ...props }: SheetModalHeaderProps) => (
  <View
    className={cn(
      "flex-col gap-1.5 border-b border-border-subtle px-5 pt-5 pb-4",
      className,
    )}
    {...props}
  />
);

type SheetModalTitleProps = React.ComponentProps<typeof DialogPrimitive.Title>;

const SheetModalTitle = ({ className, ...props }: SheetModalTitleProps) => (
  <DialogPrimitive.Title
    className={cn(
      "font-sans-semibold text-lg leading-6 text-foreground",
      className,
    )}
    {...props}
  />
);

type SheetModalDescriptionProps = React.ComponentProps<
  typeof DialogPrimitive.Description
>;

const SheetModalDescription = ({
  className,
  ...props
}: SheetModalDescriptionProps) => (
  <DialogPrimitive.Description
    className={cn(
      "font-sans text-sm leading-5 text-muted-foreground",
      className,
    )}
    {...props}
  />
);

type SheetModalBodyProps = React.ComponentProps<typeof ScrollView>;

const SheetModalBody = ({
  className,
  contentContainerClassName,
  keyboardShouldPersistTaps = "handled",
  ...props
}: SheetModalBodyProps) => (
  <ScrollView
    keyboardShouldPersistTaps={keyboardShouldPersistTaps}
    className={cn("min-h-0 shrink", className)}
    contentContainerClassName={cn("px-5 py-4", contentContainerClassName)}
    {...props}
  />
);

type SheetModalFooterProps = React.ComponentProps<typeof View>;

const SheetModalFooter = ({ className, ...props }: SheetModalFooterProps) => (
  <View
    className={cn(
      "flex-row items-center justify-end gap-2 border-t border-border-subtle px-5 py-4",
      className,
    )}
    {...props}
  />
);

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
  type SheetModalBodyProps,
  type SheetModalCloseProps,
  type SheetModalContentProps,
  type SheetModalDescriptionProps,
  type SheetModalFooterProps,
  type SheetModalHeaderProps,
  type SheetModalProps,
  type SheetModalTitleProps,
  type SheetModalTriggerProps,
};
