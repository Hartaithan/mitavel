import { Z_INDEX } from "@/constants/z-index";
import { useAndroidBackHandler } from "@/hooks/use-android-back-handler";
import {
  BottomSheetSurfaceContent,
  SHEET_BACKDROP_CLASS,
} from "@/ui/bottom-sheet-surface";
import {
  DIALOG_CLOSE_CORNER_CLASS,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  type DialogContentProps,
  type DialogOverlayProps,
  type DialogProps,
} from "@/ui/dialog.shared";
import { cn } from "@/utils/styles";
import * as DialogPrimitive from "@rn-primitives/dialog";
import { View } from "react-native";

const DialogBackHandler = () => {
  const { open, onOpenChange } = DialogPrimitive.useRootContext();

  useAndroidBackHandler(open, () => {
    onOpenChange(false);
  });

  return null;
};

const Dialog = ({ children, ...props }: DialogProps) => (
  <DialogPrimitive.Root {...props}>
    <DialogBackHandler />
    {children}
  </DialogPrimitive.Root>
);

const DialogOverlay = ({ className, ...props }: DialogOverlayProps) => (
  <DialogPrimitive.Overlay
    className={cn(SHEET_BACKDROP_CLASS, Z_INDEX.modal, className)}
    {...props}
  />
);

const DialogOpenContent = ({
  portalHost,
  overlayClassName,
  closeLabel,
  children,
  ...props
}: DialogContentProps) => (
  <BottomSheetSurfaceContent
    layer="modal"
    portalHost={portalHost}
    overlayClassName={overlayClassName}
    {...props}
  >
    <View className="gap-4 px-5 pt-5 pb-5">
      {children}
      <DialogClose
        className={DIALOG_CLOSE_CORNER_CLASS}
        aria-label={closeLabel}
        accessibilityLabel={closeLabel}
      />
    </View>
  </BottomSheetSurfaceContent>
);

const DialogContent = (props: DialogContentProps) => {
  const { open } = DialogPrimitive.useRootContext();

  if (!open && !props.forceMount) return null;

  return <DialogOpenContent {...props} />;
};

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
