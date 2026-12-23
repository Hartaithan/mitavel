import { Icon } from "@/ui/icon";
import { cn } from "@/utils/styles";
import * as DialogPrimitive from "@rn-primitives/dialog";
import { X } from "lucide-react-native";
import type * as React from "react";
import { ScrollView, View } from "react-native";

const SHEET_MODAL_HEADER_CLASS =
  "flex-col gap-1.5 border-b border-border-subtle px-5 pb-4";

interface SheetModalOpenChangeHandlers {
  readonly onOpenChange?: (open: boolean) => void;
  readonly onRequestClose?: () => void;
}

const resolveSheetModalOpenChange = (
  nextOpen: boolean,
  handlers: SheetModalOpenChangeHandlers,
): void => {
  if (!nextOpen && handlers.onRequestClose !== undefined) {
    handlers.onRequestClose();
    return;
  }
  handlers.onOpenChange?.(nextOpen);
};

interface SheetModalOwnProps {
  readonly onRequestClose?: () => void;
}

type SheetModalProps = React.ComponentProps<typeof DialogPrimitive.Root> &
  SheetModalOwnProps;

const SheetModalRoot = ({
  onOpenChange,
  onRequestClose,
  ...props
}: SheetModalProps) => {
  const handleOpenChange = (nextOpen: boolean) => {
    resolveSheetModalOpenChange(nextOpen, { onOpenChange, onRequestClose });
  };

  return <DialogPrimitive.Root onOpenChange={handleOpenChange} {...props} />;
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

interface SheetModalContentOwnProps {
  readonly portalHost?: string;
  readonly overlayClassName?: string;
}

type SheetModalContentProps = React.ComponentProps<
  typeof DialogPrimitive.Content
> &
  SheetModalContentOwnProps;

type SheetModalHeaderProps = React.ComponentProps<typeof View>;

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
  resolveSheetModalOpenChange,
  SHEET_MODAL_HEADER_CLASS,
  SheetModalBody,
  SheetModalClose,
  SheetModalDescription,
  SheetModalFooter,
  SheetModalRoot,
  SheetModalTitle,
  SheetModalTrigger,
  type SheetModalBodyProps,
  type SheetModalCloseProps,
  type SheetModalContentProps,
  type SheetModalDescriptionProps,
  type SheetModalFooterProps,
  type SheetModalHeaderProps,
  type SheetModalOpenChangeHandlers,
  type SheetModalProps,
  type SheetModalTitleProps,
  type SheetModalTriggerProps,
};
