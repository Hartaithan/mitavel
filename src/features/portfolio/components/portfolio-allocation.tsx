import type { PortfolioSummaryPerCurrencyRate } from "@/database/models/repository";
import {
  ALLOCATION_RING_CIRCUMFERENCE,
  ALLOCATION_RING_RADIUS,
  ALLOCATION_RING_STROKE_WIDTH,
  computeAllocationDashArray,
  formatAllocationNativeBalance,
  formatAllocationSharePercent,
} from "@/features/portfolio/utils/portfolio-summary";
import { useThemeColor } from "@/hooks/use-theme-color";
import { useI18n } from "@/i18n/hooks";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { toSvgId } from "@/utils/svg";
import { type FC, useId } from "react";
import { View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";

const RING_VARIABLES = [
  "--color-chart-bar-primary-end",
  "--color-primary",
  "--color-chart-gauge-end",
  "--color-chart-bar-muted-start",
] as const;

// offset by a quarter circumference so the circle arc starts at 12 o'clock without SVG transform-origin
const TWELVE_OCLOCK_DASH_OFFSET = ALLOCATION_RING_CIRCUMFERENCE * 0.25;

interface AllocationRingProps {
  readonly primaryShare: number;
}

const AllocationRing: FC<AllocationRingProps> = ({ primaryShare }) => {
  const rawId = useId();
  const [primaryEnd, primary, gaugeEnd, mutedTrack] =
    useThemeColor(RING_VARIABLES);

  if (!primaryEnd || !primary || !gaugeEnd || !mutedTrack) return null;

  const gradientId = toSvgId("allocation-ring", rawId);
  const dashArray = computeAllocationDashArray(primaryShare);

  return (
    <View
      testID="allocation-ring"
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      aria-hidden
      className="size-20 shrink-0 sm:size-22 xl:size-24"
    >
      <Svg width="100%" height="100%" viewBox="0 0 100 100" fill="none">
        <Defs>
          {/* rotated -90deg from mockup's (0%,0%)->(100%,35%) to match 12 o'clock arc offset */}
          <LinearGradient id={gradientId} x1="0%" y1="100%" x2="35%" y2="0%">
            <Stop offset="0%" stopColor={primaryEnd} stopOpacity={1} />
            <Stop offset="58%" stopColor={primary} stopOpacity={1} />
            <Stop offset="100%" stopColor={gaugeEnd} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Circle
          cx="50"
          cy="50"
          r={ALLOCATION_RING_RADIUS}
          stroke={mutedTrack}
          strokeWidth={ALLOCATION_RING_STROKE_WIDTH}
          fill="none"
        />
        <Circle
          testID="allocation-ring-primary-arc"
          cx="50"
          cy="50"
          r={ALLOCATION_RING_RADIUS}
          stroke={`url(#${gradientId})`}
          strokeWidth={ALLOCATION_RING_STROKE_WIDTH}
          strokeDasharray={dashArray}
          strokeDashoffset={TWELVE_OCLOCK_DASH_OFFSET}
          fill="none"
        />
      </Svg>
    </View>
  );
};

interface AllocationLegendRowProps {
  readonly item: PortfolioSummaryPerCurrencyRate;
  readonly isPrimary: boolean;
  readonly isFirst: boolean;
  readonly isLast: boolean;
}

const AllocationLegendRow: FC<AllocationLegendRowProps> = ({
  item,
  isPrimary,
  isFirst,
  isLast,
}) => {
  const i18n = useI18n();
  const nativeAmount = formatAllocationNativeBalance(
    i18n,
    item.totalBalanceNative,
    item.currency,
  );
  const shareLabel = formatAllocationSharePercent(
    i18n,
    item.activeCapitalShare,
  );

  return (
    <View
      testID={`allocation-legend-${item.currency}`}
      className={cn(
        "flex-row items-center justify-between gap-3 py-2",
        isFirst && "pt-0",
        isLast && "pb-0",
        !isFirst && "border-t border-border-subtle",
      )}
    >
      <View className="min-w-0 flex-1">
        <View className="flex-row items-center gap-2">
          <View
            testID={`allocation-dot-${item.currency}`}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            aria-hidden
            className={cn(
              "size-2 shrink-0 rounded-full",
              isPrimary ? "bg-primary" : "bg-chart-bar-muted-start",
            )}
          />
          <Text className="font-sans-semibold text-xs text-foreground">
            {item.currency}
          </Text>
        </View>
        <Text className="mt-0.5 pl-4 font-sans-medium text-xs text-foreground-secondary tabular-nums">
          {nativeAmount}
        </Text>
      </View>
      <Text className="shrink-0 font-figure text-base leading-none text-foreground tabular-nums">
        {shareLabel}
      </Text>
    </View>
  );
};

interface AllocationBlockProps {
  readonly rates: readonly PortfolioSummaryPerCurrencyRate[];
}

export const AllocationBlock: FC<AllocationBlockProps> = ({ rates }) => {
  const primaryShare = rates[0]?.activeCapitalShare ?? 0;

  return (
    <View
      testID="allocation-block"
      className="flex-row items-center gap-4 sm:flex-1 sm:gap-5 xl:flex-5"
    >
      <AllocationRing primaryShare={primaryShare} />
      <View className="min-w-0 flex-1">
        {rates.map((item, index) => (
          <AllocationLegendRow
            key={item.currency}
            item={item}
            isPrimary={index === 0}
            isFirst={index === 0}
            isLast={index === rates.length - 1}
          />
        ))}
      </View>
    </View>
  );
};
