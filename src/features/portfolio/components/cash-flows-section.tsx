import { hasAnyEligibleCashFlowTarget } from "@/features/cash-flow-editor/utils/cash-flow-targets";
import { CashFlowRow } from "@/features/portfolio/components/cash-flow-row";
import {
  createCashFlowDisplay,
  getCashFlowTargetIssueMap,
} from "@/features/portfolio/utils/cash-flow-display";
import type { CalendarDate } from "@/features/projection-engine/models/calendar-date";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type {
  InstrumentId,
  ProjectionInstrument,
} from "@/features/projection-engine/models/instrument";
import { useViewportLayout } from "@/hooks/use-viewport-layout";
import { useLocalized, useT } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import { Card } from "@/ui/card";
import {
  EmptyState,
  EmptyStateActions,
  EmptyStateDescription,
  EmptyStateIcon,
  EmptyStateTitle,
} from "@/ui/empty-state";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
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
  const { isMobile } = useViewportLayout();
  const label = isMobile
    ? t("cashFlows.section.addButtonShort")
    : t("cashFlows.section.addButton");

  return (
    <Button
      variant="secondary"
      className="h-10 shrink-0 rounded-xl border border-border px-3 sm:h-9"
      hitSlop={4}
      onPress={onPress}
      accessibilityLabel={t("cashFlows.section.addButton")}
    >
      <Icon as={Plus} size={14} className="text-foreground" />
      <Text>{label}</Text>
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
    <EmptyState className="mt-3 border-0 bg-transparent px-2 py-6">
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
            className="h-10 rounded-xl border border-border px-3.5 sm:h-9"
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
  readonly onAddCashFlow: () => void;
  readonly onEditCashFlow: (rule: CashFlowRule) => void;
}

export const CashFlowsSection: FC<CashFlowsSectionProps> = ({
  instruments,
  instrumentsById,
  cashFlowRules,
  calculationAnchorDate,
  onAddCashFlow,
  onEditCashFlow,
}) => {
  const t = useT();
  const cashFlowDisplay = useLocalized(createCashFlowDisplay);

  const sortedRules = cashFlowDisplay.sortRules(cashFlowRules);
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
    <Card className="gap-0 rounded-card border-border-subtle bg-card p-4 shadow-none sm:p-5">
      <View className="flex-row items-center justify-between gap-3">
        <Text className="min-w-0 flex-1 text-base font-semibold text-foreground">
          {t("cashFlows.section.titleWithCount", {
            count: cashFlowRules.length,
          })}
        </Text>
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
    </Card>
  );
};
