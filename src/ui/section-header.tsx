import { Text, TextClassContext } from "@/ui/text";
import { cn } from "@/utils/styles";
import * as React from "react";
import { View } from "react-native";

type SectionHeaderProps = React.ComponentProps<typeof View>;

const SectionHeader = ({ className, ...props }: SectionHeaderProps) => (
  <View
    className={cn("flex-row items-center justify-between gap-3", className)}
    {...props}
  />
);

type SectionHeaderContentProps = React.ComponentProps<typeof View>;

const SectionHeaderContent = ({
  className,
  ...props
}: SectionHeaderContentProps) => (
  <View className={cn("min-w-0 flex-1 gap-0.5", className)} {...props} />
);

type SectionHeaderTitleProps = React.ComponentProps<typeof Text>;

const SectionHeaderTitle = ({
  className,
  role = "heading",
  ...props
}: SectionHeaderTitleProps) => (
  <Text
    role={role}
    className={cn("font-sans-semibold text-base text-foreground", className)}
    {...props}
  />
);

type SectionHeaderDescriptionProps = React.ComponentProps<typeof Text>;

const SectionHeaderDescription = ({
  className,
  ...props
}: SectionHeaderDescriptionProps) => (
  <Text className={cn("text-xs text-muted-foreground", className)} {...props} />
);

type SectionHeaderActionProps = React.ComponentProps<typeof View>;

const SectionHeaderAction = ({
  className,
  ...props
}: SectionHeaderActionProps) => (
  <TextClassContext.Provider value="text-[13px] font-sans-medium text-muted-foreground">
    <View
      className={cn("shrink-0 flex-row items-center gap-2", className)}
      {...props}
    />
  </TextClassContext.Provider>
);

export {
  SectionHeader,
  SectionHeaderAction,
  SectionHeaderContent,
  SectionHeaderDescription,
  SectionHeaderTitle,
  type SectionHeaderActionProps,
  type SectionHeaderContentProps,
  type SectionHeaderDescriptionProps,
  type SectionHeaderProps,
  type SectionHeaderTitleProps,
};
