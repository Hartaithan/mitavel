import { Icon } from "@/ui/icon";
import { ScrollArea, type ScrollAreaProps } from "@/ui/scroll-area";
import { cn } from "@/utils/styles";
import * as DialogPrimitive from "@rn-primitives/dialog";
import { X } from "lucide-react-native";
import type * as React from "react";
import { View } from "react-native";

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
        "min-h-11 min-w-11 items-center justify-center rounded-full bg-glass-control active:bg-secondary lg:min-h-9 lg:min-w-9",
        className,
      )}
      {...props}
    >
      {children ?? (
        <Icon
          as={X}
          aria-hidden={true}
          className="size-5 shrink-0 text-foreground-secondary"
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
      "font-sans-semibold text-[21px] leading-6.5 tracking-[-0.03em] text-foreground",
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
      "font-sans text-[13px] leading-4.5 text-muted-foreground",
      className,
    )}
    {...props}
  />
);

type SheetModalBodyProps = ScrollAreaProps;

const SheetModalBody = ({
  className,
  contentContainerClassName,
  ...props
}: SheetModalBodyProps) => (
  <ScrollArea
    className={cn("min-h-0 shrink", className)}
    contentContainerClassName={cn(
      "px-5 py-4 sm:px-6 sm:py-5",
      contentContainerClassName,
    )}
    {...props}
  />
);

type SheetModalFooterProps = React.ComponentProps<typeof View>;

const SheetModalHeaderBase = ({
  className,
  ...props
}: SheetModalHeaderProps) => (
  <View
    className={cn(
      "flex-col gap-1.5 border-b border-border-subtle px-5 pb-4 sm:px-6",
      className,
    )}
    {...props}
  />
);

const SheetModalFooter = ({ className, ...props }: SheetModalFooterProps) => (
  <View
    className={cn(
      "flex-row flex-wrap items-center justify-end gap-2.5 border-t border-border-subtle px-5 py-3 sm:px-6 sm:py-4",
      className,
    )}
    {...props}
  />
);

export {
  resolveSheetModalOpenChange,
  SheetModalBody,
  SheetModalClose,
  SheetModalDescription,
  SheetModalFooter,
  SheetModalHeaderBase,
  SheetModalRoot,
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
