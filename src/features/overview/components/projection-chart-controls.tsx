import { HORIZON_PRESETS } from "@/features/overview/constants/horizons";
import type {
  HorizonPresetMonths,
  MonthlyBasis,
  ProjectionMetric,
} from "@/features/overview/models/overview";
import { useT } from "@/i18n/hooks";
import type { StaticTranslationKey } from "@/i18n/models/translation";
import { Text } from "@/ui/text";
import { cva } from "class-variance-authority";
import type { FC } from "react";
import { Pressable, View } from "react-native";

interface MonthlyBasisCopy {
  readonly primaryKey: StaticTranslationKey;
  readonly comparisonKey: StaticTranslationKey;
  readonly descriptionKey: StaticTranslationKey;
}

const MONTHLY_BASIS_COPY: Readonly<Record<MonthlyBasis, MonthlyBasisCopy>> = {
  accrued: {
    primaryKey: "overview.chart.basisAccrued",
    comparisonKey: "overview.chart.basisPaid",
    descriptionKey: "overview.chart.basisAccruedDescription",
  },
  paid: {
    primaryKey: "overview.chart.basisPaid",
    comparisonKey: "overview.chart.basisAccrued",
    descriptionKey: "overview.chart.basisPaidDescription",
  },
};

const chartPillButtonVariants = cva(
  "group min-h-11 min-w-11 flex-row items-center justify-center rounded-full px-3 py-1 lg:min-h-8 lg:min-w-8 web:cursor-pointer web:transition-colors web:outline-none web:focus-visible:ring-2 web:focus-visible:ring-ring web:motion-reduce:transition-none",
  {
    variants: {
      active: {
        true: "bg-chip-active",
        false: "bg-transparent active:bg-secondary web:hover:bg-secondary",
      },
    },
  },
);

const chartPillTextVariants = cva("font-sans-semibold text-xs tabular-nums", {
  variants: {
    active: {
      true: "text-chip-active-foreground",
      false: "text-muted-foreground web:group-hover:text-foreground",
    },
  },
});

interface ChartPillButtonProps {
  readonly label: string;
  readonly active: boolean;
  readonly onPress: () => void;
  readonly testID?: string;
}

const ChartPillButton: FC<ChartPillButtonProps> = ({
  label,
  active,
  onPress,
  testID,
}) => (
  <Pressable
    testID={testID}
    accessibilityRole="button"
    accessibilityState={{ selected: active }}
    aria-pressed={active}
    onPress={onPress}
    className={chartPillButtonVariants({ active })}
  >
    <Text className={chartPillTextVariants({ active })}>{label}</Text>
  </Pressable>
);

interface ProjectionChartLegendProps {
  readonly primaryLabel: string;
  readonly comparisonLabel: string;
}

const ProjectionChartLegend: FC<ProjectionChartLegendProps> = ({
  primaryLabel,
  comparisonLabel,
}) => (
  <View
    testID="projection-chart-legend"
    className="flex-row flex-wrap items-center gap-2.5"
  >
    <View className="flex-row items-center gap-1">
      <View className="h-0.5 w-3 rounded-full bg-ring web:bg-linear-to-r web:from-ring web:to-foreground" />
      <Text className="text-xs text-muted-foreground">{primaryLabel}</Text>
    </View>
    <View className="flex-row items-center gap-1">
      <View className="w-3 border-t border-dashed border-foreground-secondary" />
      <Text className="text-xs text-muted-foreground">{comparisonLabel}</Text>
    </View>
  </View>
);

interface ProjectionSectionHeaderProps {
  readonly metric: ProjectionMetric;
  readonly onMetricChange: (metric: ProjectionMetric) => void;
}

export const ProjectionSectionHeader: FC<ProjectionSectionHeaderProps> = ({
  metric,
  onMetricChange,
}) => {
  const t = useT();

  return (
    <View className="mt-2 flex-row flex-wrap items-center justify-between gap-2 lg:mt-5">
      <Text
        role="heading"
        aria-level={2}
        className="font-sans-semibold text-[19px] leading-[1.3] tracking-[-0.03em] text-foreground"
      >
        {t("overview.chart.title")}
      </Text>
      <View
        role="group"
        accessibilityLabel={t("overview.chart.metricGroupLabel")}
        className="flex-row rounded-full bg-background/45 p-0.5"
      >
        <ChartPillButton
          testID="projection-metric-capital"
          label={t("overview.chart.metricCapital")}
          active={metric === "capital"}
          onPress={() => onMetricChange("capital")}
        />
        <ChartPillButton
          testID="projection-metric-monthly"
          label={t("overview.chart.metricMonthly")}
          active={metric === "monthly"}
          onPress={() => onMetricChange("monthly")}
        />
      </View>
    </View>
  );
};

interface ProjectionChartControlsProps {
  readonly horizonMonths: number;
  readonly metric: ProjectionMetric;
  readonly monthlyBasis: MonthlyBasis;
  readonly onHorizonChange: (months: HorizonPresetMonths) => void;
  readonly onMonthlyBasisChange: (basis: MonthlyBasis) => void;
}

export const ProjectionChartControls: FC<ProjectionChartControlsProps> = ({
  horizonMonths,
  metric,
  monthlyBasis,
  onHorizonChange,
  onMonthlyBasisChange,
}) => {
  const t = useT();
  const isCapital = metric === "capital";
  const basisCopy = MONTHLY_BASIS_COPY[monthlyBasis];

  return (
    <>
      <View className="mt-2 flex-row flex-wrap items-center justify-between gap-2">
        <View
          role="group"
          accessibilityLabel={t("overview.chart.horizonGroupLabel")}
          className="flex-row flex-wrap items-center gap-1"
        >
          {HORIZON_PRESETS.map((preset) => (
            <ChartPillButton
              key={preset.months}
              testID={`projection-horizon-${preset.months}`}
              label={t(preset.labelKey)}
              active={horizonMonths === preset.months}
              onPress={() => onHorizonChange(preset.months)}
            />
          ))}
        </View>

        {isCapital ? (
          <ProjectionChartLegend
            primaryLabel={t("overview.chart.legendTotal")}
            comparisonLabel={t("overview.chart.legendInvested")}
          />
        ) : (
          <View
            role="group"
            accessibilityLabel={t("overview.chart.monthlyBasisGroupLabel")}
            className="flex-row gap-0.5 rounded-full bg-card p-0.5"
          >
            <ChartPillButton
              testID="projection-basis-accrued"
              label={t("overview.chart.basisAccrued")}
              active={monthlyBasis === "accrued"}
              onPress={() => onMonthlyBasisChange("accrued")}
            />
            <ChartPillButton
              testID="projection-basis-paid"
              label={t("overview.chart.basisPaid")}
              active={monthlyBasis === "paid"}
              onPress={() => onMonthlyBasisChange("paid")}
            />
          </View>
        )}
      </View>

      {!isCapital && (
        <View className="mt-3 gap-2">
          <ProjectionChartLegend
            primaryLabel={t(basisCopy.primaryKey)}
            comparisonLabel={t(basisCopy.comparisonKey)}
          />
          <Text
            testID="projection-basis-description"
            className="text-xs text-muted-foreground"
          >
            {t(basisCopy.descriptionKey)}
          </Text>
        </View>
      )}
    </>
  );
};
