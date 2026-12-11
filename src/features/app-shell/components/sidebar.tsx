import { NavItems } from "@/features/app-shell/components/nav-items";
import { useDisplayCurrency, useFxRates } from "@/hooks/use-currency";
import { useFormatters, useT } from "@/i18n/hooks";
import { Text } from "@/ui/text";
import { getFxRate } from "@/utils/currency";
import { type FC } from "react";
import { View } from "react-native";

interface SidebarMetaRowProps {
  readonly label: string;
  readonly value: string;
}

const SidebarMetaRow: FC<SidebarMetaRowProps> = ({ label, value }) => (
  <View className="flex-row items-center justify-between gap-2">
    <Text
      numberOfLines={1}
      className="min-w-0 flex-1 text-[11px] text-muted-foreground"
    >
      {label}
    </Text>
    <Text className="shrink-0 font-sans-medium text-[11px] text-foreground tabular-nums">
      {value}
    </Text>
  </View>
);

const Sidebar: FC = () => {
  const t = useT();
  const { formatNumber } = useFormatters();
  const displayCurrency = useDisplayCurrency();
  const fxRates = useFxRates();

  const usdToRubRate = getFxRate("USD", "RUB", fxRates);
  const formattedFxRate = formatNumber(usdToRubRate, {
    maximumFractionDigits: 2,
  });

  return (
    <View className="w-57 shrink-0 flex-col justify-between border-r border-border bg-sidebar p-4">
      <View>
        <View className="mb-6 flex-row items-center gap-2.5 px-2 pt-1">
          <View className="h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary">
            <Text className="font-sans-bold text-sm text-primary-foreground">
              M
            </Text>
          </View>
          <View className="min-w-0 flex-1">
            <Text className="font-sans-bold text-sm tracking-tight text-foreground">
              Mitavel
            </Text>
            <Text
              numberOfLines={1}
              className="text-[11px] text-muted-foreground"
            >
              {t("shell.brandSubtitle")}
            </Text>
          </View>
        </View>
        <NavItems variant="sidebar" className="gap-1" />
      </View>
      <View className="gap-2.5 rounded-2xl border border-border-subtle bg-surface-inset p-3.5">
        <SidebarMetaRow
          label={t("shell.displayCurrencyLabel")}
          value={displayCurrency}
        />
        <SidebarMetaRow
          label={t("shell.manualFxLabel")}
          value={`1 USD = ${formattedFxRate} RUB`}
        />
      </View>
    </View>
  );
};

export { Sidebar };
