import type {
  PortfolioSummaryPerCurrencyRate,
  PortfolioSummaryReadModel,
} from "@/database/models/repository";
import { formatActiveFxContext } from "@/features/overview/utils/overview-format";
import {
  computeOverviewEffectiveYield,
  hasActivePortfolioCapital,
} from "@/features/overview/utils/projection-series";
import { useCurrencyConverter } from "@/hooks/use-currency";
import { useI18n } from "@/i18n/hooks";
import type { I18n } from "@/i18n/models/i18n";
import type { ConvertCurrencyFn, CurrencyCode } from "@/models/currency";
import {
  SheetModal,
  SheetModalBody,
  SheetModalClose,
  SheetModalContent,
  SheetModalDescription,
  SheetModalHeader,
  SheetModalTitle,
} from "@/ui/sheet-modal";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import type { FC } from "react";
import { View } from "react-native";

const formatAnnualRate = (
  i18n: I18n,
  rate: number,
  fractionDigits: number,
): string =>
  i18n.t("templates.ratePerAnnum", {
    rate: i18n.formatters.formatNumber(rate * 100, {
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits,
    }),
  });

interface FormatCurrencyBalanceParams {
  readonly i18n: I18n;
  readonly entry: PortfolioSummaryPerCurrencyRate;
  readonly displayCurrency: CurrencyCode;
  readonly convert: ConvertCurrencyFn;
}

const formatCurrencyBalance = ({
  i18n,
  entry,
  displayCurrency,
  convert,
}: FormatCurrencyBalanceParams): string => {
  const native = i18n.formatters.formatCurrency(
    entry.totalBalanceNative,
    entry.currency,
    { maximumFractionDigits: 0 },
  );
  if (entry.currency === displayCurrency) return native;

  const converted = i18n.formatters.formatCurrency(
    convert(entry.totalBalanceNative, entry.currency, displayCurrency),
    displayCurrency,
    { maximumFractionDigits: 0 },
  );
  return i18n.t("overview.yield.nativeAndConverted", { native, converted });
};

interface CurrencyYieldRowProps {
  readonly i18n: I18n;
  readonly entry: PortfolioSummaryPerCurrencyRate;
  readonly displayCurrency: CurrencyCode;
  readonly convert: ConvertCurrencyFn;
  readonly showDivider: boolean;
}

const CurrencyYieldRow: FC<CurrencyYieldRowProps> = ({
  i18n,
  entry,
  displayCurrency,
  convert,
  showDivider,
}) => {
  const { t, formatters } = i18n;

  const shareLabel = t("overview.yield.currencyShare", {
    currency: entry.currency,
    share: formatters.formatNumber(entry.activeCapitalShare * 100, {
      maximumFractionDigits: 0,
    }),
  });
  const balanceLabel = formatCurrencyBalance({
    i18n,
    entry,
    displayCurrency,
    convert,
  });
  const rateLabel = formatAnnualRate(i18n, entry.weightedRate, 1);

  return (
    <View
      className={cn(
        "flex-row items-center justify-between gap-3",
        showDivider && "border-t border-border-subtle pt-3",
      )}
    >
      <View className="min-w-0 flex-1 gap-0.5">
        <Text className="font-sans-medium text-sm text-foreground tabular-nums">
          {shareLabel}
        </Text>
        <Text className="text-xs text-muted-foreground tabular-nums">
          {balanceLabel}
        </Text>
      </View>
      <Text className="shrink-0 font-figure text-sm text-foreground tabular-nums">
        {rateLabel}
      </Text>
    </View>
  );
};

interface EffectiveYieldSheetBodyProps {
  readonly summary: PortfolioSummaryReadModel;
}

const EffectiveYieldSheetBody: FC<EffectiveYieldSheetBodyProps> = ({
  summary,
}) => {
  const i18n = useI18n();
  const { t } = i18n;
  const converter = useCurrencyConverter();

  const effectiveYield = computeOverviewEffectiveYield(summary);
  const modeOffLabel = t("overview.yield.modeOff");
  const nominalRateLabel = formatAnnualRate(
    i18n,
    effectiveYield.nominalAnnualRate,
    2,
  );
  const afterTaxRateLabel = formatAnnualRate(
    i18n,
    effectiveYield.afterTaxAnnualRate,
    2,
  );
  const realRateLabel = formatAnnualRate(
    i18n,
    effectiveYield.realAnnualRate,
    2,
  );
  const hasActiveCapital = hasActivePortfolioCapital(summary);
  const fxContext = hasActiveCapital
    ? formatActiveFxContext(
        i18n,
        summary.perCurrencyRates,
        summary.displayCurrency,
        converter.getRate,
      )
    : null;
  const currencySubtitle =
    fxContext !== null
      ? t("overview.yield.byCurrencySubtitleWithFx", { fx: fxContext })
      : t("overview.yield.byCurrencySubtitle");

  return (
    <>
      <SheetModalHeader className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <SheetModalTitle>{t("overview.yield.sheetTitle")}</SheetModalTitle>
          <SheetModalDescription>
            {t("overview.yield.sheetSubtitle")}
          </SheetModalDescription>
        </View>
        <SheetModalClose
          aria-label={t("common.close")}
          accessibilityLabel={t("common.close")}
        />
      </SheetModalHeader>

      <SheetModalBody contentContainerClassName="gap-5">
        <View className="gap-3">
          <View className="flex-row items-baseline justify-between gap-3">
            <Text className="min-w-0 flex-1 text-sm text-foreground-secondary">
              {t("overview.yield.weightedNominalYield")}
            </Text>
            <Text className="shrink-0 font-figure text-base text-foreground tabular-nums">
              {nominalRateLabel}
            </Text>
          </View>
          <View className="flex-row items-baseline justify-between gap-3">
            <Text className="min-w-0 flex-1 text-sm text-foreground-secondary">
              {t("overview.yield.afterTaxLabel", { status: modeOffLabel })}
            </Text>
            <Text className="shrink-0 font-figure text-base text-muted-foreground tabular-nums">
              {afterTaxRateLabel}
            </Text>
          </View>
          <View className="flex-row items-baseline justify-between gap-3 border-t border-border-subtle pt-3">
            <Text className="min-w-0 flex-1 font-sans-semibold text-sm text-foreground">
              {t("overview.yield.realYieldLabel", { status: modeOffLabel })}
            </Text>
            <Text className="shrink-0 font-figure text-xl text-foreground tabular-nums">
              {realRateLabel}
            </Text>
          </View>
        </View>

        <Text className="text-xs leading-5 text-muted-foreground">
          {t("overview.yield.fisherNote")}
        </Text>

        <View className="border-t border-border-subtle pt-5">
          <Text className="font-sans-semibold text-sm text-foreground">
            {t("overview.yield.byCurrencyTitle")}
          </Text>
          <Text className="mt-1 text-xs text-muted-foreground tabular-nums">
            {currencySubtitle}
          </Text>
          {hasActiveCapital && (
            <View className="mt-3 gap-3">
              {summary.perCurrencyRates.map((entry, index) => (
                <CurrencyYieldRow
                  key={entry.currency}
                  i18n={i18n}
                  entry={entry}
                  displayCurrency={summary.displayCurrency}
                  convert={converter.convert}
                  showDivider={index > 0}
                />
              ))}
            </View>
          )}
          {!hasActiveCapital && (
            <Text className="mt-2 text-xs text-muted-foreground">
              {t("overview.yield.noActiveCapitalNote")}
            </Text>
          )}
        </View>
      </SheetModalBody>
    </>
  );
};

interface EffectiveYieldSheetProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly summary: PortfolioSummaryReadModel;
}

export const EffectiveYieldSheet: FC<EffectiveYieldSheetProps> = ({
  open,
  onOpenChange,
  summary,
}) => (
  <SheetModal open={open} onOpenChange={onOpenChange}>
    <SheetModalContent className="lg:max-w-md">
      {open && <EffectiveYieldSheetBody summary={summary} />}
    </SheetModalContent>
  </SheetModal>
);
