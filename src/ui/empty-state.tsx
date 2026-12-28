import { Text, TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import * as React from "react";
import { View } from "react-native";

type EmptyStateProps = React.ComponentProps<typeof View>;

const EmptyState = ({ className, ...props }: EmptyStateProps) => (
  <View
    className={cn(
      "items-center rounded-card border border-border-subtle bg-card px-6 py-8",
      className,
    )}
    {...props}
  />
);

type EmptyStateIconProps = React.ComponentProps<typeof View>;

const EmptyStateIcon = ({ className, ...props }: EmptyStateIconProps) => (
  <TextClassContext.Provider value="size-6 text-muted-foreground">
    <View
      aria-hidden={true}
      className={cn(
        "mb-4 size-12 items-center justify-center rounded-full border border-border bg-secondary",
        className,
      )}
      {...props}
    />
  </TextClassContext.Provider>
);

type EmptyStateTitleProps = React.ComponentProps<typeof Text>;

const EmptyStateTitle = ({ className, ...props }: EmptyStateTitleProps) => (
  <Text
    className={cn(
      "text-center font-sans-semibold text-base text-foreground",
      className,
    )}
    {...props}
  />
);

type EmptyStateDescriptionProps = React.ComponentProps<typeof Text>;

const EmptyStateDescription = ({
  className,
  ...props
}: EmptyStateDescriptionProps) => (
  <Text
    className={cn(
      "mt-1.5 max-w-sm text-center text-sm leading-5 text-muted-foreground",
      className,
    )}
    {...props}
  />
);

type EmptyStateActionsProps = React.ComponentProps<typeof View>;

const EmptyStateActions = ({ className, ...props }: EmptyStateActionsProps) => (
  <View
    className={cn(
      "mt-5 flex-row flex-wrap items-center justify-center gap-3",
      className,
    )}
    {...props}
  />
);

export {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateIcon,
  EmptyStateTitle,
  type EmptyStateActionsProps,
  type EmptyStateDescriptionProps,
  type EmptyStateIconProps,
  type EmptyStateProps,
  type EmptyStateTitleProps,
};
