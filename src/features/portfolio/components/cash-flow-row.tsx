import { DraftStatusBadge } from "@/features/draft-controls/components/draft-status-badge";
import type { CashFlowTargetIssueKind } from "@/features/portfolio/models/portfolio";
import {
  formatCashFlowDisplayName,
  formatCashFlowScheduleSummary,
  formatCashFlowSignedAmount,
  formatCashFlowTargetIssueLabel,
} from "@/features/portfolio/utils/cash-flow-display";
import { formatInstrumentOptionLabelWithRate } from "@/features/portfolio/utils/instrument-labels";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useCashFlowDraftStatus } from "@/hooks/use-portfolio";
import { useI18n } from "@/i18n/hooks";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { ArrowDownRight, ArrowUpRight, Pencil } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

interface CashFlowRowHeaderProps {
  readonly rule: CashFlowRule;
  readonly targetInstrument: ProjectionInstrument | undefined;
}

const CashFlowRowHeader: FC<CashFlowRowHeaderProps> = ({
  rule,
  targetInstrument,
}) => {
  const i18n = useI18n();
  const isContribution = rule.direction === "contribution";
  const directionColorClass = isContribution
    ? "text-positive"
    : "text-negative";

  return (
    <View className="flex-row items-start justify-between gap-2.5">
      <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-1.5">
        <Icon
          as={isContribution ? ArrowUpRight : ArrowDownRight}
          size={15}
          className={cn("shrink-0", directionColorClass)}
        />
        <Text className="shrink font-sans-semibold text-sm text-foreground">
          {formatCashFlowDisplayName(i18n, rule)}
        </Text>
        <DraftStatusBadge kind="cash_flow" id={rule.id} />
      </View>
      <Text
        className={cn(
          "shrink-0 font-figure text-sm tabular-nums",
          directionColorClass,
        )}
      >
        {formatCashFlowSignedAmount(i18n, rule, targetInstrument)}
      </Text>
    </View>
  );
};

interface CashFlowAccountLineProps {
  readonly targetInstrument: ProjectionInstrument | undefined;
  readonly targetIssue: CashFlowTargetIssueKind | null;
}

const CashFlowAccountLine: FC<CashFlowAccountLineProps> = ({
  targetInstrument,
  targetIssue,
}) => {
  const i18n = useI18n();
  const label = `${i18n.t("cashFlows.row.accountLabel")} `;

  if (targetIssue === "missing_target") {
    return (
      <Text className="text-xs leading-snug tabular-nums">
        <Text className="text-xs text-muted-foreground">{label}</Text>
        <Text className="font-sans-medium text-xs text-negative">
          {formatCashFlowTargetIssueLabel(i18n, targetIssue)}
        </Text>
      </Text>
    );
  }

  const accountText =
    targetInstrument !== undefined
      ? formatInstrumentOptionLabelWithRate(i18n, targetInstrument)
      : "";

  if (targetIssue !== null) {
    const issueLabel = formatCashFlowTargetIssueLabel(i18n, targetIssue);
    return (
      <Text className="text-xs leading-snug tabular-nums">
        <Text className="text-xs text-muted-foreground">{label}</Text>
        <Text className="font-sans-medium text-xs text-warning">
          {accountText ? `${accountText} (${issueLabel})` : issueLabel}
        </Text>
      </Text>
    );
  }

  return (
    <Text className="text-xs leading-snug tabular-nums">
      <Text className="text-xs text-muted-foreground">{label}</Text>
      <Text className="text-xs text-foreground-secondary">{accountText}</Text>
    </Text>
  );
};

interface CashFlowRowProps {
  readonly rule: CashFlowRule;
  readonly targetInstrument: ProjectionInstrument | undefined;
  readonly targetIssue: CashFlowTargetIssueKind | null;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onEdit: (rule: CashFlowRule) => void;
}

export const CashFlowRow: FC<CashFlowRowProps> = ({
  rule,
  targetInstrument,
  targetIssue,
  isFirst,
  isLast,
  onEdit,
}) => {
  const i18n = useI18n();
  const { t } = i18n;
  const draftStatus = useCashFlowDraftStatus(rule.id);
  // keep target warnings visually dominant ahead of draft highlight state
  const isDraftHighlighted =
    draftStatus !== "unchanged" && targetIssue === null;
  const editLabel = t("cashFlows.row.editAction");

  return (
    <View
      testID={`cash-flow-row-${rule.id}`}
      className={cn(
        "py-3.5",
        isFirst && "pt-2",
        isLast && "pb-1",
        !isLast && !isDraftHighlighted && "border-b border-border/60",
        isDraftHighlighted &&
          "-mx-3 my-1 rounded-xl border border-warning/35 bg-warning-muted/20 px-3",
      )}
    >
      <CashFlowRowHeader rule={rule} targetInstrument={targetInstrument} />
      <View className="mt-2 flex-row items-end justify-between gap-3">
        <View className="min-w-0 flex-1 gap-1">
          <Text className="text-xs leading-snug tabular-nums">
            <Text className="text-xs text-muted-foreground">
              {`${t("cashFlows.row.scheduleLabel")} `}
            </Text>
            <Text className="text-xs text-foreground-secondary">
              {formatCashFlowScheduleSummary(i18n, rule.schedule)}
            </Text>
          </Text>
          <CashFlowAccountLine
            targetInstrument={targetInstrument}
            targetIssue={targetIssue}
          />
        </View>
        <Button
          variant="secondary"
          size="sm"
          className="min-h-11 shrink-0 rounded-xl border border-border px-3 lg:h-8 lg:min-h-8 lg:px-2.5"
          onPress={() => onEdit(rule)}
          accessibilityLabel={`${editLabel} ${formatCashFlowDisplayName(i18n, rule)}`}
        >
          <Icon as={Pencil} size={12} className="text-foreground-secondary" />
          <Text className="font-sans-semibold text-xs text-foreground-secondary">
            {editLabel}
          </Text>
        </Button>
      </View>
    </View>
  );
};
