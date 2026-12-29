import { cn } from "@/utils/styles";
import type { FC, PropsWithChildren } from "react";
import { View } from "react-native";

interface FormRowProps extends PropsWithChildren {
  readonly className?: string;
}

export const FormRow: FC<FormRowProps> = ({ children, className }) => (
  <View className={cn("gap-3 md:flex-row md:items-start", className)}>
    {children}
  </View>
);
