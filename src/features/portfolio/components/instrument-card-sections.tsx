import type { ReadModelLifecycleStatus } from "@/database/models/read-model-types";
import type { PortfolioInstrumentRow } from "@/database/models/repository";
import { DraftStatusBadge } from "@/features/draft-controls/components/draft-status-badge";
import type { IdentityIconConfig } from "@/features/portfolio/models/portfolio";
import {
  buildRolloverSourceInfo,
  formatInstrumentDisplayName,
  formatInstrumentKindBadgeLabel,
  formatInstrumentLifecycleLabel,
  formatInstrumentMaturityDetailLabel,
  formatInstrumentRoutingLabel,
  formatInstrumentScheduleSummary,
  formatInstrumentStatusBadgeLabel,
} from "@/features/portfolio/utils/instrument-labels";
import type {
  InstrumentId,
  ProjectionInstrument,
  TermDepositInstrument,
} from "@/features/projection-engine/models/instrument";
import { useI18n } from "@/i18n/hooks";
import type { CurrencyCode } from "@/models/currency";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import {
  ArrowRight,
  CalendarClock,
  Landmark,
  type LucideIcon,
  Pencil,
  PiggyBank,
  SlidersHorizontal,
} from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

const isWithdrawAtMaturity = (instrument: ProjectionInstrument): boolean =>
  instrument.kind === "term_deposit" &&
  (instrument.maturityAction === undefined ||
    instrument.maturityAction.kind === "withdraw");

const getIdentityIconConfig = (
  instrument: ProjectionInstrument,
  status: ReadModelLifecycleStatus,
): IdentityIconConfig => {
  if (status === "planned") {
    return {
      icon: CalendarClock,
      containerClassName: "bg-secondary",
      iconClassName: "text-ring",
    };
  }
  if (instrument.kind === "savings_account") {
    return {
      icon: PiggyBank,
      containerClassName: "bg-secondary",
      iconClassName: "text-positive",
    };
  }
  return {
    icon: Landmark,
    containerClassName: "bg-secondary",
    iconClassName: "text-foreground-secondary",
  };
};

interface CardIdentitySectionProps {
  readonly instrument: ProjectionInstrument;
  readonly status: ReadModelLifecycleStatus;
}

export const CardIdentitySection: FC<CardIdentitySectionProps> = ({
  instrument,
  status,
}) => {
  const i18n = useI18n();
  const { t, formatters } = i18n;
  const iconConfig = getIdentityIconConfig(instrument, status);
  const statusLabel = formatInstrumentStatusBadgeLabel(i18n, status);
  const formattedRate = formatters.formatNumber(instrument.annualRate * 100, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });

  return (
    <View className="min-w-0 flex-row items-center gap-3 sm:flex-1">
      <View
        className={cn(
          "size-11 shrink-0 items-center justify-center rounded-full",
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
          <Text className="shrink font-sans-semibold text-base text-foreground">
            {formatInstrumentDisplayName(i18n, instrument)}
          </Text>
          <Badge
            variant={
              instrument.kind === "savings_account" ? "positive" : "secondary"
            }
          >
            <Text className="font-sans-semibold text-xs">
              {formatInstrumentKindBadgeLabel(i18n, instrument)}
            </Text>
          </Badge>
          {statusLabel !== undefined && (
            <Badge variant={status === "planned" ? "primary" : "secondary"}>
              <Text className="font-sans-semibold text-xs">{statusLabel}</Text>
            </Badge>
          )}
          {isWithdrawAtMaturity(instrument) && (
            <Badge variant="secondary" className="bg-secondary/80">
              <Text className="font-sans-medium text-xs text-muted-foreground">
                {t("portfolio.card.badges.withdrawAtMaturity")}
              </Text>
            </Badge>
          )}
          <DraftStatusBadge kind="instrument" id={instrument.id} />
        </View>
        <View className="mt-0.5 flex-row flex-wrap items-center gap-x-1.5">
          <Text className="font-figure text-xs text-foreground-secondary tabular-nums">
            {`${formattedRate}% ${t("portfolio.summary.ratePerAnnumUnit")}`}
          </Text>
          <Text className="text-xs text-subtle-foreground">{"·"}</Text>
          <Text className="text-xs text-muted-foreground tabular-nums">
            {formatInstrumentLifecycleLabel(i18n, instrument, status)}
          </Text>
        </View>
      </View>
    </View>
  );
};

interface CardFinancialSectionProps {
  readonly instrument: ProjectionInstrument;
  readonly row: PortfolioInstrumentRow;
  readonly displayCurrency: CurrencyCode;
  readonly rolloverSource?: TermDepositInstrument;
}

export const CardFinancialSection: FC<CardFinancialSectionProps> = ({
  instrument,
  row,
  displayCurrency,
  rolloverSource,
}) => {
  const i18n = useI18n();
  const { t, formatters } = i18n;
  const nativeBalanceText = formatters.formatCurrency(
    row.openingBalanceNative,
    instrument.currency,
  );
  const sourceInfo =
    row.status === "planned"
      ? buildRolloverSourceInfo(i18n, rolloverSource)
      : undefined;

  if (sourceInfo !== undefined) {
    return (
      <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1.5 pl-14 sm:shrink-0 sm:justify-end sm:pl-0">
        <View className="items-start sm:items-end">
          <Text className="text-xs text-muted-foreground">
            {t("portfolio.card.rollover.openingAddition")}
          </Text>
          <Text className="font-figure text-sm text-foreground-secondary tabular-nums">
            {nativeBalanceText}
          </Text>
        </View>
        <View className="items-start border-l border-border-subtle pl-4 sm:items-end">
          <Text className="text-xs text-muted-foreground">
            {t("portfolio.card.rollover.fromSource", {
              source: sourceInfo.sourceName,
            })}
          </Text>
          <Text className="font-figure text-lg leading-tight text-foreground tabular-nums">
            {formatters.formatCurrency(
              sourceInfo.rolloverPrincipal,
              instrument.currency,
            )}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View className="min-w-0 items-start pl-14 sm:shrink-0 sm:items-end sm:pl-0">
      <Text className="font-figure text-lg leading-tight text-foreground tabular-nums">
        {nativeBalanceText}
      </Text>
      {row.currency !== displayCurrency && (
        <Text className="mt-0.5 text-xs text-muted-foreground tabular-nums">
          {t("portfolio.card.fxEquivalent", {
            amount: formatters.formatCurrency(
              row.openingBalanceDisplay,
              displayCurrency,
              { maximumFractionDigits: 0 },
            ),
            rate: formatters.formatNumber(row.toDisplayMultiplier, {
              maximumFractionDigits: 4,
            }),
          })}
        </Text>
      )}
      {row.status === "active" && (
        <Text className="mt-1 font-figure text-xs text-positive tabular-nums">
          {t("portfolio.card.monthlyYield", {
            amount: formatters.formatCurrency(
              row.monthlyYieldDisplay,
              displayCurrency,
              { maximumFractionDigits: 0, signed: true },
            ),
          })}
        </Text>
      )}
    </View>
  );
};

interface CardActionButtonProps {
  readonly icon: LucideIcon;
  readonly label: string;
  readonly onPress: () => void;
}

const CardActionButton: FC<CardActionButtonProps> = ({
  icon,
  label,
  onPress,
}) => (
  <Button
    variant="secondary"
    size="sm"
    onPress={onPress}
    className="min-h-11 flex-1 rounded-xl border border-border px-3 sm:flex-none lg:h-9 lg:min-h-9"
  >
    <Icon as={icon} size={13} className="text-foreground-secondary" />
    <Text className="font-sans-semibold text-xs text-foreground-secondary">
      {label}
    </Text>
  </Button>
);

interface CardFooterSectionProps {
  readonly instrument: ProjectionInstrument;
  readonly canOverride: boolean;
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly onOverride: (instrument: ProjectionInstrument) => void;
  readonly onEdit: (instrument: ProjectionInstrument) => void;
}

export const CardFooterSection: FC<CardFooterSectionProps> = ({
  instrument,
  canOverride,
  instrumentsById,
  onOverride,
  onEdit,
}) => {
  const i18n = useI18n();
  const { t, formatters } = i18n;
  const maturityDetailLabel = formatInstrumentMaturityDetailLabel(
    i18n,
    instrument,
    instrumentsById,
  );

  return (
    <View className="mt-3 flex-col gap-3 sm:ml-14 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <View className="min-w-0 gap-1.5 sm:flex-1">
        <View className="flex-row flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <View className="min-w-0 shrink flex-row items-center gap-1">
            <Icon as={ArrowRight} size={12} className="shrink-0 text-ring" />
            <Text className="shrink font-sans-medium text-xs text-foreground">
              {formatInstrumentRoutingLabel(i18n, instrument, instrumentsById)}
            </Text>
          </View>
          <Text className="text-xs text-subtle-foreground">{"·"}</Text>
          <Text className="text-xs text-muted-foreground">
            {formatInstrumentScheduleSummary(i18n, instrument)}
          </Text>
        </View>
        {maturityDetailLabel !== undefined && (
          <Text className="text-xs text-foreground-secondary">
            {maturityDetailLabel}
          </Text>
        )}
        <View className="flex-row flex-wrap items-center gap-1.5">
          <Text className="text-xs text-subtle-foreground tabular-nums">
            {t("portfolio.card.balanceAnchor", {
              date: formatters.formatCalendarDate(instrument.balanceAnchorDate),
            })}
          </Text>
          {instrument.capabilities.replenishable && (
            <Badge
              variant="positive"
              className="bg-positive-muted/80 px-2 py-0.5"
            >
              <Text className="font-sans-semibold text-xs">
                {t("portfolio.card.capabilities.replenishable")}
              </Text>
            </Badge>
          )}
          {instrument.capabilities.partialWithdrawalAllowed && (
            <Badge
              variant="positive"
              className="bg-positive-muted/80 px-2 py-0.5"
            >
              <Text className="font-sans-semibold text-xs">
                {t("portfolio.card.capabilities.partialWithdrawal")}
              </Text>
            </Badge>
          )}
        </View>
      </View>

      <View className="w-full flex-row items-center gap-2.5 sm:w-auto sm:shrink-0">
        {canOverride && (
          <CardActionButton
            icon={SlidersHorizontal}
            label={t("portfolio.card.actions.override")}
            onPress={() => onOverride(instrument)}
          />
        )}
        <CardActionButton
          icon={Pencil}
          label={t("portfolio.card.actions.edit")}
          onPress={() => onEdit(instrument)}
        />
      </View>
    </View>
  );
};
