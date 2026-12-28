import { buttonTextVariants, buttonVariants } from "@/ui/button";
import { TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import * as AlertDialogPrimitive from "@rn-primitives/alert-dialog";
import type { VariantProps } from "class-variance-authority";
import type * as React from "react";
import type { View } from "react-native";

type AlertDialogProps = React.ComponentProps<typeof AlertDialogPrimitive.Root>;

type AlertDialogTriggerProps = React.ComponentProps<
  typeof AlertDialogPrimitive.Trigger
>;

const AlertDialogTrigger = (props: AlertDialogTriggerProps) => (
  <AlertDialogPrimitive.Trigger {...props} />
);

type AlertDialogPortalProps = React.ComponentProps<
  typeof AlertDialogPrimitive.Portal
>;

const AlertDialogPortal = (props: AlertDialogPortalProps) => (
  <AlertDialogPrimitive.Portal {...props} />
);

type AlertDialogOverlayProps = Omit<
  React.ComponentProps<typeof AlertDialogPrimitive.Overlay>,
  "asChild"
>;

interface AlertDialogContentOwnProps {
  readonly portalHost?: string;
  readonly overlayClassName?: string;
}

type AlertDialogContentProps = React.ComponentProps<
  typeof AlertDialogPrimitive.Content
> &
  AlertDialogContentOwnProps;

type AlertDialogHeaderProps = React.ComponentProps<typeof View>;

type AlertDialogFooterProps = React.ComponentProps<typeof View>;

type AlertDialogTitleProps = React.ComponentProps<
  typeof AlertDialogPrimitive.Title
>;

const AlertDialogTitle = ({ className, ...props }: AlertDialogTitleProps) => (
  <AlertDialogPrimitive.Title
    className={cn(
      "font-sans-semibold text-lg leading-6 tracking-tight text-foreground",
      className,
    )}
    {...props}
  />
);

type AlertDialogDescriptionProps = React.ComponentProps<
  typeof AlertDialogPrimitive.Description
>;

const AlertDialogDescription = ({
  className,
  ...props
}: AlertDialogDescriptionProps) => (
  <AlertDialogPrimitive.Description
    className={cn(
      "font-sans text-[13px] leading-4.5 text-muted-foreground",
      className,
    )}
    {...props}
  />
);

type AlertDialogActionProps = React.ComponentProps<
  typeof AlertDialogPrimitive.Action
> &
  VariantProps<typeof buttonVariants>;

interface SharedAlertDialogActionProps extends AlertDialogActionProps {
  readonly responsiveClassName: string;
}

const SharedAlertDialogAction = ({
  className,
  responsiveClassName,
  variant,
  size,
  ...props
}: SharedAlertDialogActionProps) => (
  <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
    <AlertDialogPrimitive.Action
      className={cn(
        buttonVariants({ variant, size }),
        responsiveClassName,
        className,
      )}
      {...props}
    />
  </TextClassContext.Provider>
);

type AlertDialogCancelProps = React.ComponentProps<
  typeof AlertDialogPrimitive.Cancel
> &
  VariantProps<typeof buttonVariants>;

interface SharedAlertDialogCancelProps extends AlertDialogCancelProps {
  readonly responsiveClassName: string;
}

const SharedAlertDialogCancel = ({
  className,
  responsiveClassName,
  variant = "outline",
  size,
  ...props
}: SharedAlertDialogCancelProps) => (
  <TextClassContext.Provider value={buttonTextVariants({ variant, size })}>
    <AlertDialogPrimitive.Cancel
      className={cn(
        buttonVariants({ variant, size }),
        responsiveClassName,
        className,
      )}
      {...props}
    />
  </TextClassContext.Provider>
);

export {
  AlertDialogDescription,
  AlertDialogPortal,
  AlertDialogTitle,
  AlertDialogTrigger,
  SharedAlertDialogAction,
  SharedAlertDialogCancel,
  type AlertDialogActionProps,
  type AlertDialogCancelProps,
  type AlertDialogContentProps,
  type AlertDialogDescriptionProps,
  type AlertDialogFooterProps,
  type AlertDialogHeaderProps,
  type AlertDialogOverlayProps,
  type AlertDialogPortalProps,
  type AlertDialogProps,
  type AlertDialogTitleProps,
  type AlertDialogTriggerProps,
};
