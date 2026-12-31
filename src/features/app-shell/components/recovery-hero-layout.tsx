import { Button, type ButtonProps } from "@/ui/button";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import type { FC, PropsWithChildren } from "react";
import { View } from "react-native";

export const RecoveryHeroButton: FC<ButtonProps> = ({
  className,
  ...props
}) => (
  <Button
    className={cn(
      "mt-8 h-auto min-h-11 w-full rounded-full px-7 sm:h-auto sm:w-auto lg:h-11 lg:min-h-11",
      className,
    )}
    {...props}
  />
);

interface RecoveryHeroLayoutProps extends PropsWithChildren {
  readonly testID: string;
  readonly code?: string;
  readonly title: string;
  readonly description: string;
  readonly message?: string | null;
}

export const RecoveryHeroLayout: FC<RecoveryHeroLayoutProps> = ({
  testID,
  code,
  title,
  description,
  message,
  children,
}) => {
  const hasCode = Boolean(code);
  const hasMessage = Boolean(message);

  return (
    <View
      testID={testID}
      className="mx-auto w-full max-w-xl items-center px-4 py-12 sm:px-0"
    >
      {hasCode && (
        <Text className="text-center font-figure text-7xl leading-none tracking-tighter text-foreground tabular-nums sm:text-8xl lg:text-[108px]">
          {code}
        </Text>
      )}

      <Text
        role="heading"
        aria-level="1"
        className={cn(
          "text-center text-foreground",
          hasCode
            ? "mt-5 font-sans-semibold text-2xl leading-8 tracking-[-0.03em] sm:text-3xl"
            : "font-figure text-4xl leading-[1.08] tracking-[-0.04em] sm:text-5xl lg:text-6xl",
        )}
      >
        {title}
      </Text>

      <Text className="mt-3.5 max-w-md text-center text-sm leading-6 text-foreground-secondary sm:text-[15px]">
        {description}
      </Text>

      {hasMessage && (
        <View className="mt-5 max-w-md rounded-xl border border-negative/25 bg-glass-surface px-4 py-2.5">
          <Text
            testID="error-boundary-dev-message"
            className="text-center text-xs leading-5 text-subtle-foreground"
          >
            {message}
          </Text>
        </View>
      )}

      {children}
    </View>
  );
};
