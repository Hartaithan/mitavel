import { Z_INDEX } from "@/constants/z-index";
import {
  DIALOG_CLOSE_CORNER_CLASS,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  DialogClose as SharedDialogClose,
  type DialogCloseProps,
  type DialogContentProps,
  type DialogOverlayProps,
  type DialogProps,
} from "@/ui/dialog.shared";
import { cn } from "@/utils/styles";
import * as DialogPrimitive from "@rn-primitives/dialog";
import type { GestureResponderEvent } from "react-native";

const DIALOG_CLOSE_WEB_CLASS =
  "cursor-pointer transition-colors outline-none hover:bg-secondary/80 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

const Dialog = (props: DialogProps) => <DialogPrimitive.Root {...props} />;

const DialogClose = ({ asChild, className, ...props }: DialogCloseProps) => (
  <SharedDialogClose
    asChild={asChild}
    className={asChild ? className : cn(DIALOG_CLOSE_WEB_CLASS, className)}
    {...props}
  />
);

const DialogOverlay = ({
  className,
  onPress,
  ...props
}: DialogOverlayProps) => {
  const { onOpenChange } = DialogPrimitive.useRootContext();

  const handleOverlayPress = (event: GestureResponderEvent): void => {
    onPress?.(event);
    if (event.target === event.currentTarget && !event.isDefaultPrevented()) {
      onOpenChange(false);
    }
  };

  return (
    <DialogPrimitive.Overlay
      className={cn(
        "animate-in fade-in-0 fixed inset-0 flex cursor-default flex-col items-stretch justify-end bg-black/60 p-0 *:cursor-auto md:items-center md:justify-center md:p-6",
        Z_INDEX.modal,
        className,
      )}
      onPress={handleOverlayPress}
      {...props}
    />
  );
};

const DialogContent = ({
  className,
  portalHost,
  overlayClassName,
  closeLabel,
  children,
  ...props
}: DialogContentProps) => (
  <DialogPortal hostName={portalHost}>
    <DialogOverlay className={overlayClassName}>
      <DialogPrimitive.Content
        className={cn(
          "animate-in fade-in-0 max-md:slide-in-from-bottom-4 md:zoom-in-95 relative flex max-h-[88dvh] w-full flex-col gap-4 rounded-t-3xl border-t border-border bg-card px-5 pt-5 pb-safe-offset-5 shadow-lg shadow-black/25 duration-200 md:max-w-lg md:rounded-3xl md:border md:p-6",
          className,
        )}
        {...props}
      >
        {children}
        <DialogClose
          className={DIALOG_CLOSE_CORNER_CLASS}
          aria-label={closeLabel}
          accessibilityLabel={closeLabel}
        />
      </DialogPrimitive.Content>
    </DialogOverlay>
  </DialogPortal>
);

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
