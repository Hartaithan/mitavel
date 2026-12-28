import { Z_INDEX } from "@/constants/z-index";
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
import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import * as AlertDialogPrimitive from "@rn-primitives/alert-dialog";
import { View } from "react-native";

const AlertDialog = (props: AlertDialogProps) => (
  <AlertDialogPrimitive.Root {...props} />
);

const AlertDialogOverlay = ({
  className,
  ...props
}: AlertDialogOverlayProps) => (
  <AlertDialogPrimitive.Overlay
    className={cn(
      "animate-in fade-in-0 fixed inset-0 flex flex-col items-stretch justify-end bg-black/75 p-0 duration-180 motion-reduce:animate-none md:items-center md:justify-center md:p-6",
      Z_INDEX.alert,
      className,
    )}
    {...props}
  />
);

const AlertDialogContent = ({
  className,
  portalHost,
  overlayClassName,
  ...props
}: AlertDialogContentProps) => (
  <AlertDialogPortal hostName={portalHost}>
    <AlertDialogOverlay className={overlayClassName}>
      <AlertDialogPrimitive.Content
        className={cn(
          "animate-in fade-in-0 max-md:slide-in-from-bottom-4 md:zoom-in-95 flex max-h-[88dvh] w-full flex-col gap-4 rounded-t-3xl border border-b-0 border-glass-border bg-popover px-5 pt-5 pb-safe-offset-5 shadow-lg shadow-black/25 duration-180 motion-reduce:animate-none md:max-w-sm md:rounded-[20px] md:border-b md:p-6",
          className,
        )}
        {...props}
      />
    </AlertDialogOverlay>
  </AlertDialogPortal>
);

const AlertDialogHeader = ({ className, ...props }: AlertDialogHeaderProps) => (
  <TextClassContext.Provider value="text-center md:text-left">
    <View className={cn("flex flex-col gap-2", className)} {...props} />
  </TextClassContext.Provider>
);

const AlertDialogFooter = ({ className, ...props }: AlertDialogFooterProps) => (
  <View
    className={cn(
      "flex flex-col-reverse gap-2 md:flex-row md:justify-end",
      className,
    )}
    {...props}
  />
);

const WEB_ALERT_BUTTON_CLASS = "max-md:min-h-12 max-md:w-full";

const AlertDialogAction = (props: AlertDialogActionProps) => (
  <SharedAlertDialogAction
    responsiveClassName={WEB_ALERT_BUTTON_CLASS}
    {...props}
  />
);

const AlertDialogCancel = (props: AlertDialogCancelProps) => (
  <SharedAlertDialogCancel
    responsiveClassName={WEB_ALERT_BUTTON_CLASS}
    {...props}
  />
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
