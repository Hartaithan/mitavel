import { AmbientGlow } from "@/features/app-shell/components/ambient-glow";
import { HeaderForecastContext } from "@/features/app-shell/components/header-forecast-context";
import { getScreenContentPadding } from "@/features/app-shell/constants/layout";
import type {
  HeaderForecastContextVariant,
  ScreenPadding,
} from "@/features/app-shell/models/layout";
import { WorkingDraftBar } from "@/features/draft-controls/components/working-draft-bar";
import { getViewportLayout } from "@/hooks/use-viewport-layout";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { type FC, type ReactNode } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const resolveHeaderContextVariant = (
  showHeaderContext: boolean,
  isDesktop: boolean,
  isWideDesktop: boolean,
): HeaderForecastContextVariant | null => {
  if (!showHeaderContext || !isDesktop) return null;
  return isWideDesktop ? "inline" : "stacked";
};

interface ScreenContentProps {
  readonly title?: string;
  readonly subtitle?: string;
  readonly headerRight?: ReactNode;
  readonly banner?: ReactNode;
  readonly standalone: boolean;
  readonly headerContextVariant: HeaderForecastContextVariant | null;
  readonly contentClassName?: string;
  readonly children: ReactNode;
}

const ScreenContent: FC<ScreenContentProps> = ({
  title,
  subtitle,
  headerRight,
  banner,
  standalone,
  headerContextVariant,
  contentClassName,
  children,
}) => {
  const hasHeader = Boolean(
    title || subtitle || headerRight || headerContextVariant,
  );
  return (
    <View
      testID="screen-workspace"
      className={cn(
        "mx-auto w-full max-w-360 grow px-4 sm:px-7 lg:px-8 xl:px-10",
        contentClassName,
      )}
    >
      {hasHeader && (
        <View className="mb-6 flex-row flex-wrap items-center justify-between gap-3 lg:mb-8">
          <View className="min-w-0 flex-1">
            {title && (
              <Text
                role="heading"
                aria-level="1"
                className="font-sans-semibold text-2xl leading-7.5 tracking-[-0.04em] text-foreground"
              >
                {title}
              </Text>
            )}
            {subtitle && (
              <Text className="mt-1 text-xs text-muted-foreground sm:text-[13px]">
                {subtitle}
              </Text>
            )}
          </View>
          {headerContextVariant === "inline" && (
            <HeaderForecastContext
              variant="inline"
              hasActions={Boolean(headerRight)}
            />
          )}
          {headerRight && (
            <View className="shrink-0 flex-row flex-wrap items-center gap-2">
              {headerRight}
            </View>
          )}
          {headerContextVariant === "stacked" && (
            <HeaderForecastContext variant="stacked" />
          )}
        </View>
      )}
      {!standalone && <WorkingDraftBar className="mb-5 lg:mb-6" />}
      {banner && <View className="mb-6">{banner}</View>}
      {children}
    </View>
  );
};

interface ScreenBodyProps {
  readonly scrollable: boolean;
  readonly padding: ScreenPadding;
  readonly children: ReactNode;
}

const ScreenBody: FC<ScreenBodyProps> = ({ scrollable, padding, children }) => {
  if (!scrollable) {
    return (
      <View testID="screen-static-body" className="flex-1" style={padding}>
        {children}
      </View>
    );
  }

  return (
    <ScrollView
      testID="screen-scroll-view"
      className="min-h-0 flex-1 web:scroll-pt-4 web:scroll-pb-28 lg:web:scroll-pb-16"
      contentContainerStyle={{ ...padding, flexGrow: 1 }}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
};

interface ScreenContainerProps {
  readonly title?: string;
  readonly subtitle?: string;
  readonly headerRight?: ReactNode;
  readonly banner?: ReactNode;
  readonly backdrop?: ReactNode;
  readonly scrollable?: boolean;
  readonly standalone?: boolean;
  readonly showAmbientGlow?: boolean;
  readonly showHeaderContext?: boolean;
  readonly children: ReactNode;
  readonly className?: string;
  readonly contentClassName?: string;
}

const ScreenContainer: FC<ScreenContainerProps> = ({
  title,
  subtitle,
  headerRight,
  banner,
  backdrop,
  scrollable = true,
  standalone = false,
  showAmbientGlow = standalone,
  showHeaderContext = !standalone,
  children,
  className,
  contentClassName,
}) => {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const { isDesktop, isWideDesktop } = getViewportLayout(width);

  const headerContextVariant = resolveHeaderContextVariant(
    showHeaderContext,
    isDesktop,
    isWideDesktop,
  );
  const padding = getScreenContentPadding({
    isDesktop,
    standalone,
    topInset: insets.top,
    bottomInset: insets.bottom,
    fontScale,
  });

  return (
    <View
      testID="screen-container"
      className={cn(
        "relative min-h-0 flex-1 overflow-hidden",
        standalone ? "bg-background" : "bg-transparent",
        className,
      )}
    >
      {showAmbientGlow && <AmbientGlow />}
      {backdrop}
      <ScreenBody scrollable={scrollable} padding={padding}>
        <ScreenContent
          title={title}
          subtitle={subtitle}
          headerRight={headerRight}
          banner={banner}
          standalone={standalone}
          headerContextVariant={headerContextVariant}
          contentClassName={contentClassName}
        >
          {children}
        </ScreenContent>
      </ScreenBody>
    </View>
  );
};

export { ScreenContainer };
