import { InstrumentSparkline } from "@/features/portfolio/components/instrument-sparkline";
import type { InstrumentMetricSummary } from "@/features/portfolio/models/portfolio";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useT } from "@/i18n/hooks";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import {
  ArrowRight,
  type LucideIcon,
  Pencil,
  SlidersHorizontal,
} from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

export type CardBadgeVariant = "primary" | "warning" | "positive" | "secondary";

export interface IdentityIconConfig {
  readonly icon: LucideIcon;
  readonly containerClassName: string;
  readonly iconClassName: string;
}

export interface CardIdentitySectionProps {
  readonly isMobile: boolean;
  readonly displayName: string;
  readonly badgeLabel: string;
  readonly badgeVariant: CardBadgeVariant;
  readonly iconConfig: IdentityIconConfig;
  readonly rateLabel: string;
  readonly lifecycleLabel: string;
}

export const CardIdentitySection: FC<CardIdentitySectionProps> = ({
  isMobile,
  displayName,
  badgeLabel,
  badgeVariant,
  iconConfig,
  rateLabel,
  lifecycleLabel,
}) => (
  <View
    className={cn("min-w-0 flex-row items-center gap-3", !isMobile && "flex-1")}
  >
    <View
      className={cn(
        "h-10 w-10 shrink-0 items-center justify-center rounded-2xl border",
        iconConfig.containerClassName,
      )}
    >
      <Icon
        as={iconConfig.icon}
        size={18}
        className={iconConfig.iconClassName}
      />
    </View>
    <View className="min-w-0 flex-1">
      <View className="flex-row flex-wrap items-center gap-1.5">
        <Text
          numberOfLines={1}
          className="shrink font-sans-semibold text-sm text-foreground sm:text-[15px]"
        >
          {displayName}
        </Text>
        <Badge variant={badgeVariant}>
          <Text className="font-sans-semibold text-[10px]">{badgeLabel}</Text>
        </Badge>
      </View>
      <View className="mt-0.5 flex-row flex-wrap items-center gap-x-1.5">
        <Text className="font-sans-semibold text-xs text-foreground-secondary tabular-nums">
          {rateLabel}
        </Text>
        <Text className="text-xs text-subtle-foreground">{"·"}</Text>
        <Text className="text-xs text-muted-foreground tabular-nums">
          {lifecycleLabel}
        </Text>
      </View>
    </View>
  </View>
);

interface CardBalanceStackProps {
  readonly isMobile: boolean;
  readonly nativeBalanceText: string;
  readonly fxEquivalentText?: string;
  readonly monthlyYieldText?: string;
}

const CardBalanceStack: FC<CardBalanceStackProps> = ({
  isMobile,
  nativeBalanceText,
  fxEquivalentText,
  monthlyYieldText,
}) => (
  <View className={isMobile ? "items-start" : "items-end"}>
    <Text className="font-sans-bold text-base leading-tight text-foreground tabular-nums">
      {nativeBalanceText}
    </Text>
    {fxEquivalentText !== undefined && (
      <Text className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
        {fxEquivalentText}
      </Text>
    )}
    {!isMobile && monthlyYieldText !== undefined && (
      <Text className="mt-0.5 font-sans-semibold text-xs text-positive tabular-nums">
        {monthlyYieldText}
      </Text>
    )}
  </View>
);

export interface CardFinancialSectionProps {
  readonly isMobile: boolean;
  readonly metrics: InstrumentMetricSummary;
  readonly nativeBalanceText: string;
  readonly fxEquivalentText?: string;
  readonly monthlyYieldText?: string;
}

export const CardFinancialSection: FC<CardFinancialSectionProps> = ({
  isMobile,
  metrics,
  nativeBalanceText,
  fxEquivalentText,
  monthlyYieldText,
}) => {
  if (isMobile) {
    return (
      <View className="shrink-0 flex-row items-center justify-between gap-3">
        <CardBalanceStack
          isMobile
          nativeBalanceText={nativeBalanceText}
          fxEquivalentText={fxEquivalentText}
        />
        <View className="flex-row items-center gap-2.5">
          <InstrumentSparkline
            points={metrics.sparklinePoints}
            trend={metrics.sparklineTrend}
          />
          {monthlyYieldText !== undefined && (
            <Text className="font-sans-semibold text-xs text-positive tabular-nums">
              {monthlyYieldText}
            </Text>
          )}
        </View>
      </View>
    );
  }

  return (
    <View className="shrink-0 flex-row items-center justify-end gap-3.5">
      <InstrumentSparkline
        points={metrics.sparklinePoints}
        trend={metrics.sparklineTrend}
      />
      <CardBalanceStack
        isMobile={false}
        nativeBalanceText={nativeBalanceText}
        fxEquivalentText={fxEquivalentText}
        monthlyYieldText={monthlyYieldText}
      />
    </View>
  );
};

interface CapabilityBadgeProps {
  readonly label: string;
}

const CapabilityBadge: FC<CapabilityBadgeProps> = ({ label }) => (
  <Badge variant="positive" className="px-2 py-0.5">
    <Text className="font-sans-semibold text-[10px]">{label}</Text>
  </Badge>
);

interface CardActionButtonProps {
  readonly icon: LucideIcon;
  readonly label: string;
  readonly isMobile: boolean;
  readonly onPress: () => void;
}

const CardActionButton: FC<CardActionButtonProps> = ({
  icon,
  label,
  isMobile,
  onPress,
}) => (
  <Button
    variant="secondary"
    size="sm"
    onPress={onPress}
    className={cn(
      "min-h-11 rounded-xl border border-border px-3 sm:h-8 sm:min-h-0",
      isMobile && "flex-1",
    )}
  >
    <Icon as={icon} className="size-3.5 text-foreground-secondary" />
    <Text className="font-sans-semibold text-xs text-foreground-secondary">
      {label}
    </Text>
  </Button>
);

export interface CardFooterSectionProps {
  readonly isMobile: boolean;
  readonly instrument: ProjectionInstrument;
  readonly canOverride: boolean;
  readonly routingLabel: string;
  readonly scheduleSummary: string;
  readonly anchorLabel: string;
  readonly onOverride: (instrument: ProjectionInstrument) => void;
  readonly onEdit: (instrument: ProjectionInstrument) => void;
}

export const CardFooterSection: FC<CardFooterSectionProps> = ({
  isMobile,
  instrument,
  canOverride,
  routingLabel,
  scheduleSummary,
  anchorLabel,
  onOverride,
  onEdit,
}) => {
  const t = useT();
  return (
    <View
      className={cn(
        "mt-4 border-t border-border/50 pt-3.5",
        isMobile
          ? "flex-col gap-3.5"
          : "flex-row items-center justify-between gap-4",
      )}
    >
      <View className={cn("min-w-0 gap-1.5", !isMobile && "flex-1")}>
        <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <View className="min-w-0 shrink flex-row items-center gap-1">
            <Icon as={ArrowRight} className="size-3 shrink-0 text-ring" />
            <Text className="shrink font-sans-medium text-xs text-foreground">
              {routingLabel}
            </Text>
          </View>
          <Text className="text-xs text-subtle-foreground">{"·"}</Text>
          <Text className="text-xs text-muted-foreground">
            {scheduleSummary}
          </Text>
        </View>
        <View className="flex-row flex-wrap items-center gap-1.5">
          <Text className="text-[11px] text-subtle-foreground tabular-nums">
            {anchorLabel}
          </Text>
          {instrument.capabilities.replenishable && (
            <CapabilityBadge
              label={t("portfolio.card.capabilities.replenishable")}
            />
          )}
          {instrument.capabilities.partialWithdrawalAllowed && (
            <CapabilityBadge
              label={t("portfolio.card.capabilities.partialWithdrawal")}
            />
          )}
        </View>
      </View>

      <View className="shrink-0 flex-row items-center gap-2.5">
        {canOverride && (
          <CardActionButton
            icon={SlidersHorizontal}
            label={t("portfolio.card.actions.override")}
            isMobile={isMobile}
            onPress={() => onOverride(instrument)}
          />
        )}
        <CardActionButton
          icon={Pencil}
          label={t("portfolio.card.actions.edit")}
          isMobile={isMobile}
          onPress={() => onEdit(instrument)}
        />
      </View>
    </View>
  );
};
