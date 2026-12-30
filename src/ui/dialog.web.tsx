import { Z_INDEX } from "@/constants/z-index";
import {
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
import {
  createModalOutsideDismissHandler,
  hasOpenWebPopper,
} from "@/utils/web-popover-dismiss";
import * as DialogPrimitive from "@rn-primitives/dialog";
import type { GestureResponderEvent } from "react-native";

const Dialog = (props: DialogProps) => <DialogPrimitive.Root {...props} />;

const DialogClose = ({ asChild, className, ...props }: DialogCloseProps) => {
  if (asChild) {
    return <SharedDialogClose asChild className={className} {...props} />;
  }
  return (
    <SharedDialogClose
      className={cn(
        "cursor-pointer transition-colors outline-none hover:bg-secondary focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
};

const DialogOverlay = ({
  className,
  onPress,
  ...props
}: DialogOverlayProps) => {
  const { onOpenChange } = DialogPrimitive.useRootContext();

  // close on direct backdrop press unless a nested popper is open (so the click dismisses only the popper first)
  const handleOverlayPress = (event: GestureResponderEvent): void => {
    onPress?.(event);
    if (
      event.target === event.currentTarget &&
      !event.isDefaultPrevented() &&
      !hasOpenWebPopper()
    ) {
      onOpenChange(false);
    }
  };

  return (
    <DialogPrimitive.Overlay
      className={cn(
        "animate-in fade-in-0 fixed inset-0 flex cursor-default flex-col items-stretch justify-end bg-black/75 p-0 duration-180 *:cursor-auto motion-reduce:animate-none md:items-center md:justify-center md:p-6",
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
  onPointerDownOutside,
  children,
  ...props
}: DialogContentProps) => (
  <DialogPortal hostName={portalHost}>
    <DialogOverlay className={overlayClassName}>
      <DialogPrimitive.Content
        // keep dialog open when a backdrop click is meant to dismiss an open nested popper
        onPointerDownOutside={createModalOutsideDismissHandler(
          onPointerDownOutside,
        )}
        className={cn(
          "animate-in fade-in-0 max-md:slide-in-from-bottom-4 md:zoom-in-95 relative flex max-h-[88dvh] w-full flex-col gap-4 rounded-t-3xl border border-b-0 border-glass-border bg-popover px-5 pt-5 pb-safe-offset-5 shadow-lg shadow-black/25 duration-180 motion-reduce:animate-none md:max-w-lg md:rounded-[20px] md:border-b md:p-6",
          className,
        )}
        {...props}
      >
        {children}
        <DialogClose
          className="absolute top-3.5 right-3.5"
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
