import { Z_INDEX } from "@/constants/z-index";
import {
  SheetModalClose as SharedSheetModalClose,
  SHEET_MODAL_HEADER_CLASS,
  SheetModalBody,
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
  "cursor-pointer transition-colors outline-none motion-reduce:transition-none hover:bg-secondary focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring";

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
        "animate-in fade-in-0 fixed inset-0 flex cursor-default items-stretch justify-end bg-black/75 p-0 duration-180 *:cursor-auto motion-reduce:animate-none lg:items-center lg:justify-center lg:p-6",
        Z_INDEX.modal,
        overlayClassName,
      )}
    >
      <DialogPrimitive.Content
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
  <View
    className={cn(SHEET_MODAL_HEADER_CLASS, "pt-5", className)}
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
};
