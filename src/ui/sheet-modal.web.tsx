import { Z_INDEX } from "@/constants/z-index";
import {
  SHEET_MODAL_HEADER_CLASS,
  SheetModalBody,
  SheetModalClose as SharedSheetModalClose,
  SheetModalDescription,
  SheetModalFooter,
  SheetModalRoot,
  SheetModalTitle,
  SheetModalTrigger,
  type SheetModalCloseProps,
  type SheetModalContentProps,
  type SheetModalHeaderProps,
  type SheetModalProps,
} from "@/ui/sheet-modal.shared";
import { cn } from "@/utils/styles";
import * as DialogPrimitive from "@rn-primitives/dialog";
import { View } from "react-native";

const SHEET_MODAL_CLOSE_WEB_CLASS =
  "cursor-pointer transition-colors outline-none hover:bg-secondary/80 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

const SheetModal = (props: SheetModalProps) => <SheetModalRoot {...props} />;

const SheetModalClose = ({
  asChild,
  className,
  ...props
}: SheetModalCloseProps) => (
  <SharedSheetModalClose
    asChild={asChild}
    className={asChild ? className : cn(SHEET_MODAL_CLOSE_WEB_CLASS, className)}
    {...props}
  />
);

const SheetModalContent = ({
  className,
  portalHost,
  overlayClassName,
  children,
  ...props
}: SheetModalContentProps) => (
  <DialogPrimitive.Portal hostName={portalHost}>
    <DialogPrimitive.Overlay
      className={cn(
        "animate-in fade-in-0 fixed inset-0 flex cursor-default items-stretch justify-end bg-black/60 p-0 *:cursor-auto lg:items-center lg:justify-center lg:p-6",
        Z_INDEX.modal,
        overlayClassName,
      )}
    >
      <DialogPrimitive.Content
        className={cn(
          "animate-in fade-in-0 max-lg:slide-in-from-bottom-4 lg:zoom-in-95 flex max-h-[88dvh] min-h-0 w-full flex-col overflow-hidden rounded-t-[24px] border-t border-border bg-card pb-[env(safe-area-inset-bottom)] shadow-lg shadow-black/25 duration-200 lg:max-w-lg lg:rounded-[24px] lg:border lg:pb-0",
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
  <View className={cn(SHEET_MODAL_HEADER_CLASS, "pt-5", className)} {...props} />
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
