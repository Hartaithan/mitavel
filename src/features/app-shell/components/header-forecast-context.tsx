import type { HeaderForecastContextVariant } from "@/features/app-shell/models/layout";
import { useDisplayCurrency, useFxRates } from "@/hooks/use-currency";
import { useCalculationAnchorDate } from "@/hooks/use-portfolio";
import { useI18n } from "@/i18n/hooks";
import { Text } from "@/ui/text";
import { getFxRate } from "@/utils/fx-rates";
import { cn } from "@/utils/styles";
import { type FC } from "react";
import { View } from "react-native";

const CONTAINER_CLASSES: Readonly<
  Record<HeaderForecastContextVariant, string>
> = {
  inline: "flex-row items-center gap-5",
  stacked: "w-full flex-row flex-wrap items-center gap-x-5 gap-y-1",
};

interface ForecastContextEntryProps {
  readonly variant: HeaderForecastContextVariant;
  readonly label: string;
  readonly value: string;
  readonly tabular?: boolean;
}

const ForecastContextEntry: FC<ForecastContextEntryProps> = ({
  variant,
  label,
  value,
  tabular = false,
}) => {
  if (variant === "stacked") {
    return (
      <Text
        className={cn(
          "text-xs text-muted-foreground",
          tabular && "tabular-nums",
        )}
      >
        {`${label} ${value}`}
      </Text>
    );
  }

  return (
    <View>
      <Text className="text-xs text-subtle-foreground">{label}</Text>
      <Text
        className={cn(
          "mt-1 font-sans-medium text-xs text-foreground",
          tabular && "tabular-nums",
        )}
      >
        {value}
      </Text>
    </View>
  );
};

interface HeaderForecastContextProps {
  readonly variant: HeaderForecastContextVariant;
  readonly hasActions?: boolean;
}

const HeaderForecastContext: FC<HeaderForecastContextProps> = ({
  variant,
  hasActions = false,
}) => {
  const { t, formatters } = useI18n();
  const anchorDate = useCalculationAnchorDate();
  const displayCurrency = useDisplayCurrency();
  const fxRates = useFxRates();

  const usdToRubRate = getFxRate("USD", "RUB", fxRates);
  const formattedRate = formatters.formatNumber(usdToRubRate, {
    maximumFractionDigits: 2,
  });

  return (
    <View
      testID={`header-forecast-context-${variant}`}
      className={cn(
        CONTAINER_CLASSES[variant],
        variant === "inline" &&
          hasActions &&
          "mr-2 border-r border-border pr-5",
      )}
    >
      <ForecastContextEntry
        variant={variant}
        label={t("shell.forecastFromLabel")}
        value={formatters.formatCalendarDate(anchorDate, "medium")}
        tabular
      />
      <ForecastContextEntry
        variant={variant}
        label={t("shell.displayCurrencyLabel")}
        value={displayCurrency}
      />
      <ForecastContextEntry
        variant={variant}
        label={t("shell.manualFxLabel")}
        value={`1 USD = ${formattedRate} RUB`}
        tabular
      />
    </View>
  );
};

export { HeaderForecastContext };
