import { Z_INDEX } from "@/constants/z-index";
import {
  SheetModalClose as SharedSheetModalClose,
  SheetModalBody,
  SheetModalDescription,
  SheetModalFooter,
  SheetModalHeaderBase,
  SheetModalRoot,
  SheetModalTitle,
  SheetModalTrigger,
  type SheetModalCloseProps,
  type SheetModalContentProps,
  type SheetModalHeaderProps,
  type SheetModalProps,
} from "@/ui/sheet-modal.shared";
import { cn } from "@/utils/styles";
import { createModalOutsideDismissHandler } from "@/utils/web-popover-dismiss";
import * as DialogPrimitive from "@rn-primitives/dialog";

const SheetModal = (props: SheetModalProps) => <SheetModalRoot {...props} />;

const SheetModalClose = ({
  asChild,
  className,
  ...props
}: SheetModalCloseProps) => {
  if (asChild) {
    return <SharedSheetModalClose asChild className={className} {...props} />;
  }
  return (
    <SharedSheetModalClose
      className={cn(
        "cursor-pointer transition-colors outline-none hover:bg-secondary focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
        className,
      )}
      {...props}
    />
  );
};

const SheetModalContent = ({
  className,
  portalHost,
  overlayClassName,
  onPointerDownOutside,
  children,
  ...props
}: SheetModalContentProps) => (
  <DialogPrimitive.Portal hostName={portalHost}>
    <DialogPrimitive.Overlay
      className={cn(
        "animate-in fade-in-0 fixed inset-0 flex cursor-default items-stretch justify-end bg-black/75 p-0 duration-180 *:cursor-auto motion-reduce:animate-none lg:items-center lg:justify-center lg:p-6",
        Z_INDEX.modal,
        overlayClassName,
      )}
    >
      <DialogPrimitive.Content
        // keep modal open when a backdrop click is meant to dismiss an open nested popper
        onPointerDownOutside={createModalOutsideDismissHandler(
          onPointerDownOutside,
        )}
        className={cn(
          "animate-in fade-in-0 max-lg:slide-in-from-bottom-4 lg:zoom-in-95 flex max-h-[88dvh] min-h-0 w-full flex-col overflow-hidden rounded-t-3xl border border-b-0 border-glass-border bg-popover pb-safe shadow-lg shadow-black/25 duration-180 motion-reduce:animate-none lg:w-lg lg:max-w-lg lg:rounded-[20px] lg:border-b lg:pb-0",
          Z_INDEX.modal,
          className,
        )}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Overlay>
  </DialogPrimitive.Portal>
);

const SheetModalHeader = ({ className, ...props }: SheetModalHeaderProps) => (
  <SheetModalHeaderBase className={cn("pt-5", className)} {...props} />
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
};
