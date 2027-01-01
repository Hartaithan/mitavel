import { ScreenContainer } from "@/features/app-shell/components/screen-container";
import { InstrumentFormModalController } from "@/features/instrument-editor/components/instrument-form-modal-controller";
import type { InstrumentFormModalHandle } from "@/features/instrument-editor/models/instrument-form";
import { OverviewOnboardingEmptyState } from "@/features/overview/components/onboarding-empty-state";
import { OverviewEffectiveYieldLine } from "@/features/overview/components/overview-effective-yield-line";
import { OverviewHeaderActions } from "@/features/overview/components/overview-header-actions";
import { OverviewHeroBalance } from "@/features/overview/components/overview-hero-balance";
import {
  OverviewErrorFallback,
  OverviewLoadingSkeleton,
  OverviewReadErrorBanner,
} from "@/features/overview/components/overview-states";
import { ProjectionChart } from "@/features/overview/components/projection-chart";
import { ProjectionHorizonSummary } from "@/features/overview/components/projection-horizon-summary";
import { useOverviewForecast } from "@/features/overview/hooks/use-overview-forecast";
import { formatForecastRangeSubtitle } from "@/features/overview/utils/overview-format";
import { useInstrumentCount, usePortfolioActions } from "@/hooks/use-portfolio";
import { useI18n, useT } from "@/i18n/hooks";
import { useRef, type FC } from "react";
import { View } from "react-native";

const OverviewEmptyScreen: FC = () => {
  const t = useT();
  const addModalRef = useRef<InstrumentFormModalHandle>(null);

  return (
    <>
      <ScreenContainer
        title={t("nav.overview")}
        subtitle={t("overview.header.emptySubtitle")}
      >
        <OverviewOnboardingEmptyState
          onAddInstrument={() => addModalRef.current?.open()}
        />
      </ScreenContainer>
      <InstrumentFormModalController ref={addModalRef} />
    </>
  );
};

interface OverviewForecastScreenProps {
  readonly instrumentCount: number;
}

const OverviewForecastScreen: FC<OverviewForecastScreenProps> = ({
  instrumentCount,
}) => {
  const i18n = useI18n();
  const { setHorizonMonths } = usePortfolioActions();
  const forecast = useOverviewForecast();

  const subtitle =
    forecast.kind === "ready"
      ? formatForecastRangeSubtitle(
          i18n,
          forecast.anchorDate,
          forecast.horizonSummary.endMonthKey,
        )
      : undefined;
  const isStaleError = forecast.kind === "ready" && forecast.isStaleError;

  return (
    <ScreenContainer
      title={i18n.t("nav.overview")}
      subtitle={subtitle}
      headerRight={
        <OverviewHeaderActions hasUrgentMaturity={forecast.hasUrgentMaturity} />
      }
      banner={isStaleError ? <OverviewReadErrorBanner /> : undefined}
    >
      {forecast.kind === "loading" && <OverviewLoadingSkeleton />}
      {forecast.kind === "error" && <OverviewErrorFallback />}
      {forecast.kind === "ready" && (
        <View
          testID="overview-layout-shell"
          className="flex-col gap-8 lg:flex-row lg:items-start xl:gap-12"
        >
          <View className="min-w-0 lg:flex-1">
            <ProjectionChart
              summary={forecast.summary}
              forecastRows={forecast.forecastRows}
              anchorDate={forecast.anchorDate}
              horizonMonths={forecast.horizonMonths}
              maturityEventsByMonth={forecast.maturityEventsByMonth}
              onHorizonChange={setHorizonMonths}
            >
              <OverviewHeroBalance
                summary={forecast.summary}
                instrumentCount={instrumentCount}
              >
                <OverviewEffectiveYieldLine summary={forecast.summary} />
              </OverviewHeroBalance>
            </ProjectionChart>
            <ProjectionHorizonSummary
              summary={forecast.horizonSummary}
              displayCurrency={forecast.summary.displayCurrency}
            />
          </View>
        </View>
      )}
    </ScreenContainer>
  );
};

export const OverviewScreen: FC = () => {
  const instrumentCount = useInstrumentCount();

  if (instrumentCount === 0) return <OverviewEmptyScreen />;
  return <OverviewForecastScreen instrumentCount={instrumentCount} />;
};
