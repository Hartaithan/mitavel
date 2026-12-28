import { Icon } from "@/ui/icon";
import { cn } from "@/utils/styles";
import * as DialogPrimitive from "@rn-primitives/dialog";
import { X } from "lucide-react-native";
import type * as React from "react";
import { View } from "react-native";

const DIALOG_CLOSE_BUTTON_BASE_CLASS =
  "min-h-11 min-w-11 items-center justify-center rounded-full bg-glass-control active:bg-secondary lg:min-h-9 lg:min-w-9";

const DIALOG_CLOSE_CORNER_CLASS = "absolute top-3.5 right-3.5";

type DialogProps = React.ComponentProps<typeof DialogPrimitive.Root>;

type DialogTriggerProps = React.ComponentProps<typeof DialogPrimitive.Trigger>;

const DialogTrigger = (props: DialogTriggerProps) => (
  <DialogPrimitive.Trigger {...props} />
);

type DialogPortalProps = React.ComponentProps<typeof DialogPrimitive.Portal>;

const DialogPortal = (props: DialogPortalProps) => (
  <DialogPrimitive.Portal {...props} />
);

type DialogCloseProps = React.ComponentProps<typeof DialogPrimitive.Close>;

const DialogClose = ({
  asChild,
  className,
  children,
  ...props
}: DialogCloseProps) => {
  if (asChild) {
    return (
      <DialogPrimitive.Close asChild className={className} {...props}>
        {children}
      </DialogPrimitive.Close>
    );
  }

  return (
    <DialogPrimitive.Close
      className={cn(DIALOG_CLOSE_BUTTON_BASE_CLASS, className)}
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

type DialogOverlayProps = React.ComponentProps<typeof DialogPrimitive.Overlay>;

interface DialogContentOwnProps {
  readonly portalHost?: string;
  readonly overlayClassName?: string;
  readonly closeLabel?: string;
}

type DialogContentProps = React.ComponentProps<typeof DialogPrimitive.Content> &
  DialogContentOwnProps;

type DialogHeaderProps = React.ComponentProps<typeof View>;

const DialogHeader = ({ className, ...props }: DialogHeaderProps) => (
  <View
    className={cn("flex flex-col gap-1.5 text-center md:text-left", className)}
    {...props}
  />
);

type DialogFooterProps = React.ComponentProps<typeof View>;

const DialogFooter = ({ className, ...props }: DialogFooterProps) => (
  <View
    className={cn(
      "flex flex-col-reverse gap-2 md:flex-row md:justify-end",
      className,
    )}
    {...props}
  />
);

type DialogTitleProps = React.ComponentProps<typeof DialogPrimitive.Title>;

const DialogTitle = ({ className, ...props }: DialogTitleProps) => (
  <DialogPrimitive.Title
    className={cn(
      "font-sans-semibold text-[21px] leading-6.5 tracking-[-0.03em] text-foreground",
      className,
    )}
    {...props}
  />
);

type DialogDescriptionProps = React.ComponentProps<
  typeof DialogPrimitive.Description
>;

const DialogDescription = ({ className, ...props }: DialogDescriptionProps) => (
  <DialogPrimitive.Description
    className={cn(
      "font-sans text-[13px] leading-4.5 text-muted-foreground",
      className,
    )}
    {...props}
  />
);

export {
  DIALOG_CLOSE_BUTTON_BASE_CLASS,
  DIALOG_CLOSE_CORNER_CLASS,
  DialogClose,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
  type DialogCloseProps,
  type DialogContentProps,
  type DialogDescriptionProps,
  type DialogFooterProps,
  type DialogHeaderProps,
  type DialogOverlayProps,
  type DialogPortalProps,
  type DialogProps,
  type DialogTitleProps,
  type DialogTriggerProps,
};
