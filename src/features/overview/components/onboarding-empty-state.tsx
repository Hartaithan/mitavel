import { ImportBackupButton } from "@/components/import-backup-button";
import { useT } from "@/i18n/hooks";
import type { StaticTranslationKey } from "@/i18n/models/translation";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import {
  CalendarClock,
  Percent,
  Plus,
  Receipt,
  Sparkles,
  type LucideIcon,
} from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

interface OnboardingHighlightDescriptor {
  readonly id: string;
  readonly icon: LucideIcon;
  readonly titleKey: StaticTranslationKey;
  readonly descriptionKey: StaticTranslationKey;
}

const ONBOARDING_HIGHLIGHTS: readonly OnboardingHighlightDescriptor[] = [
  {
    id: "tax-and-inflation",
    icon: Percent,
    titleKey: "overview.empty.highlights.taxAndInflationTitle",
    descriptionKey: "overview.empty.highlights.taxAndInflationDescription",
  },
  {
    id: "maturity-alerts",
    icon: CalendarClock,
    titleKey: "overview.empty.highlights.maturityAlertsTitle",
    descriptionKey: "overview.empty.highlights.maturityAlertsDescription",
  },
  {
    id: "expense-coverage",
    icon: Receipt,
    titleKey: "overview.empty.highlights.expenseCoverageTitle",
    descriptionKey: "overview.empty.highlights.expenseCoverageDescription",
  },
];

interface OnboardingHighlightItemProps {
  readonly highlight: OnboardingHighlightDescriptor;
  readonly isFirst: boolean;
}

const OnboardingHighlightItem: FC<OnboardingHighlightItemProps> = ({
  highlight,
  isFirst,
}) => {
  const t = useT();

  return (
    <View
      className={cn(
        "min-w-0 flex-1 gap-2.5",
        !isFirst &&
          "border-t border-glass-border pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7",
      )}
    >
      <View
        aria-hidden={true}
        className="size-9 items-center justify-center rounded-xl border border-border bg-secondary/80"
      >
        <Icon as={highlight.icon} className="size-4.5 text-primary" />
      </View>
      <Text
        role="heading"
        aria-level="3"
        className="font-sans-semibold text-sm text-foreground"
      >
        {t(highlight.titleKey)}
      </Text>
      <Text className="text-xs leading-5 text-muted-foreground sm:text-[13px]">
        {t(highlight.descriptionKey)}
      </Text>
    </View>
  );
};

interface OverviewOnboardingEmptyStateProps {
  readonly onAddInstrument: () => void;
}

export const OverviewOnboardingEmptyState: FC<
  OverviewOnboardingEmptyStateProps
> = ({ onAddInstrument }) => {
  const t = useT();

  return (
    <View
      testID="overview-onboarding-empty-state"
      className="gap-8 pt-1 lg:gap-10 lg:pt-3"
    >
      <View className="max-w-2xl py-4 sm:py-6 lg:py-8">
        <View
          aria-hidden={true}
          className="mb-4 size-12 items-center justify-center rounded-full border border-border bg-secondary"
        >
          <Icon as={Sparkles} className="size-5.5 text-ring" />
        </View>
        <Text
          role="heading"
          aria-level="2"
          className="font-figure text-3xl leading-[1.12] tracking-[-0.03em] text-foreground sm:text-4xl lg:text-[42px]"
        >
          {t("overview.empty.title")}
        </Text>
        <Text className="mt-3 max-w-xl text-sm leading-6 text-foreground-secondary sm:text-[15px]">
          {t("overview.empty.description")}
        </Text>
        <View className="mt-6 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Button
            className="h-auto min-h-11 w-full rounded-xl px-5 sm:h-auto sm:w-auto lg:h-10 lg:min-h-10"
            onPress={onAddInstrument}
          >
            <Icon
              as={Plus}
              aria-hidden={true}
              className="size-4 text-primary-foreground"
            />
            <Text>{t("overview.empty.addFirstInstrument")}</Text>
          </Button>
          <ImportBackupButton className="h-auto w-full sm:h-auto sm:w-auto lg:h-10" />
        </View>
      </View>

      <View className="flex-col gap-5 border-t border-glass-border pt-6 lg:flex-row lg:gap-7 lg:pt-8">
        {ONBOARDING_HIGHLIGHTS.map((highlight, index) => (
          <OnboardingHighlightItem
            key={highlight.id}
            highlight={highlight}
            isFirst={index === 0}
          />
        ))}
      </View>
    </View>
  );
};
