import { CashFlowRow } from "@/features/portfolio/components/cash-flow-row";
import { sortCashFlowRules } from "@/features/portfolio/utils/cash-flow-display";
import {
  getCashFlowTargetIssueMap,
  hasAnyEligibleCashFlowTarget,
} from "@/features/portfolio/utils/cash-flow-targets";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import { useI18n, useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateIcon,
  EmptyStateTitle,
} from "@/ui/empty-state";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { ArrowLeftRight, Plus } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

interface AddCashFlowSectionButtonProps {
  readonly onPress: () => void;
}

const AddCashFlowSectionButton: FC<AddCashFlowSectionButtonProps> = ({
  onPress,
}) => {
  const t = useT();

  return (
    <Button
      variant="secondary"
      className="min-h-11 shrink-0 rounded-xl border border-border px-3 lg:h-9 lg:min-h-9"
      hitSlop={4}
      onPress={onPress}
      accessibilityLabel={t("cashFlows.section.addButton")}
    >
      <Icon as={Plus} size={14} className="text-foreground" />
      <Text>{t("cashFlows.section.addButtonShort")}</Text>
    </Button>
  );
};

interface CashFlowsEmptyFallbackProps {
  readonly hasEligibleTargets: boolean;
  readonly onAddCashFlow: () => void;
}

const CashFlowsEmptyFallback: FC<CashFlowsEmptyFallbackProps> = ({
  hasEligibleTargets,
  onAddCashFlow,
}) => {
  const t = useT();
  const title = hasEligibleTargets
    ? t("cashFlows.empty.title")
    : t("cashFlows.empty.noEligibleTargetsTitle");
  const description = hasEligibleTargets
    ? t("cashFlows.empty.description")
    : t("cashFlows.empty.noEligibleTargetsDescription");

  return (
    <EmptyState
      testID="cash-flows-empty-fallback"
      className="mt-3 border-0 bg-transparent px-2 py-6"
    >
      <EmptyStateIcon>
        <Icon
          as={ArrowLeftRight}
          className={hasEligibleTargets ? "text-ring" : "text-muted-foreground"}
        />
      </EmptyStateIcon>
      <EmptyStateTitle>{title}</EmptyStateTitle>
      <EmptyStateDescription>{description}</EmptyStateDescription>
      {hasEligibleTargets && (
        <EmptyStateActions>
          <Button
            variant="secondary"
            className="min-h-11 rounded-xl border border-border px-3.5 lg:h-9 lg:min-h-9"
            onPress={onAddCashFlow}
          >
            <Icon as={Plus} size={14} className="text-foreground" />
            <Text>{t("cashFlows.section.addButton")}</Text>
          </Button>
        </EmptyStateActions>
      )}
    </EmptyState>
  );
};

interface CashFlowsSectionProps {
  readonly instruments: readonly ProjectionInstrument[];
  readonly instrumentsById: ReadonlyMap<InstrumentId, ProjectionInstrument>;
  readonly cashFlowRules: readonly CashFlowRule[];
  readonly calculationAnchorDate: CalendarDate;
  readonly className?: string;
  readonly onAddCashFlow: () => void;
  readonly onEditCashFlow: (rule: CashFlowRule) => void;
}

export const CashFlowsSection: FC<CashFlowsSectionProps> = ({
  instruments,
  instrumentsById,
  cashFlowRules,
  calculationAnchorDate,
  className,
  onAddCashFlow,
  onEditCashFlow,
}) => {
  const i18n = useI18n();
  const { t } = i18n;

  const sortedRules = sortCashFlowRules(i18n, cashFlowRules);
  const targetIssueMap = getCashFlowTargetIssueMap(
    cashFlowRules,
    instruments,
    calculationAnchorDate,
  );
  const hasEligibleTargets = hasAnyEligibleCashFlowTarget(
    instruments,
    calculationAnchorDate,
  );

  return (
    <View
      testID="cash-flows-section"
      className={cn("rounded-2xl bg-card p-4 xl:p-5", className)}
    >
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1">
          <Text
            role="heading"
            aria-level="2"
            className="font-sans-semibold text-base text-foreground"
          >
            {t("cashFlows.section.titleWithCount", {
              count: cashFlowRules.length,
            })}
          </Text>
          <Text className="mt-0.5 text-xs text-muted-foreground">
            {t("cashFlows.section.subtitle")}
          </Text>
        </View>
        <AddCashFlowSectionButton onPress={onAddCashFlow} />
      </View>

      {sortedRules.length === 0 && (
        <CashFlowsEmptyFallback
          hasEligibleTargets={hasEligibleTargets}
          onAddCashFlow={onAddCashFlow}
        />
      )}

      {sortedRules.length > 0 && (
        <View className="mt-3">
          {sortedRules.map((rule, index) => (
            <CashFlowRow
              key={rule.id}
              rule={rule}
              targetInstrument={instrumentsById.get(rule.targetInstrumentId)}
              targetIssue={targetIssueMap.get(rule.id) ?? null}
              isFirst={index === 0}
              isLast={index === sortedRules.length - 1}
              onEdit={onEditCashFlow}
            />
          ))}
        </View>
      )}
    </View>
  );
};
