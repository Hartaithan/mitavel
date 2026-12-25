import { AmbientGlow } from "@/features/app-shell/components/ambient-glow";
import { getBottomNavClearance } from "@/features/app-shell/constants/layout";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { type FC, type ReactNode } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface ScreenContentProps {
  readonly title?: string;
  readonly subtitle?: string;
  readonly headerRight?: ReactNode;
  readonly banner?: ReactNode;
  readonly horizontalPaddingClass: string;
  readonly contentClassName?: string;
  readonly children: ReactNode;
}

const ScreenContent: FC<ScreenContentProps> = ({
  title,
  subtitle,
  headerRight,
  banner,
  horizontalPaddingClass,
  contentClassName,
  children,
}) => {
  const hasHeader = Boolean(title || subtitle || headerRight);
  return (
    <View
      className={cn(
        "mx-auto w-full max-w-300 grow",
        horizontalPaddingClass,
        contentClassName,
      )}
    >
      {hasHeader && (
        <View className="mb-4 flex-row items-start justify-between gap-3">
          <View className="min-w-0 flex-1">
            {title && (
              <Text
                role="heading"
                aria-level="1"
                className="font-sans-bold text-2xl leading-7.5 tracking-tight text-foreground"
              >
                {title}
              </Text>
            )}
            {subtitle && (
              <Text className="mt-1 text-xs text-muted-foreground">
                {subtitle}
              </Text>
            )}
          </View>
          {headerRight && <View className="shrink-0">{headerRight}</View>}
        </View>
      )}
      {banner && <View className="mb-4">{banner}</View>}
      {children}
    </View>
  );
};

export interface ScreenContainerProps {
  readonly title?: string;
  readonly subtitle?: string;
  readonly headerRight?: ReactNode;
  readonly banner?: ReactNode;
  readonly scrollable?: boolean;
  readonly showAmbientGlow?: boolean;
  readonly children: ReactNode;
  readonly className?: string;
  readonly contentClassName?: string;
}

const ScreenContainer: FC<ScreenContainerProps> = ({
  title,
  subtitle,
  headerRight,
  banner,
  scrollable = true,
  showAmbientGlow = true,
  children,
  className,
  contentClassName,
}) => {
  const insets = useSafeAreaInsets();
  const { isDesktop } = useViewportLayout();

  const paddingTop = isDesktop ? 28 : insets.top + 16;
  const paddingBottom = isDesktop ? 32 : getBottomNavClearance(insets.bottom);
  const horizontalPaddingClass = isDesktop ? "px-6 lg:px-7" : "px-4";

  return (
    <View
      className={cn(
        "relative min-h-0 flex-1 overflow-hidden bg-background",
        className,
      )}
    >
      {showAmbientGlow ? <AmbientGlow /> : null}
      {scrollable ? (
        <ScrollView
          className="min-h-0 flex-1"
          contentContainerStyle={{ paddingTop, paddingBottom, flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <ScreenContent
            title={title}
            subtitle={subtitle}
            headerRight={headerRight}
            banner={banner}
            horizontalPaddingClass={horizontalPaddingClass}
            contentClassName={contentClassName}
          >
            {children}
          </ScreenContent>
        </ScrollView>
      ) : (
        <View className="flex-1" style={{ paddingTop, paddingBottom }}>
          <ScreenContent
            title={title}
            subtitle={subtitle}
            headerRight={headerRight}
            banner={banner}
            horizontalPaddingClass={horizontalPaddingClass}
            contentClassName={contentClassName}
          >
            {children}
          </ScreenContent>
        </View>
      )}
    </View>
  );
};

export { ScreenContainer };
