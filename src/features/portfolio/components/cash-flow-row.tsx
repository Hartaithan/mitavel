import type { CashFlowTargetIssueKind } from "@/features/cash-flow-editor/models/cash-flow-form";
import type { CashFlowDraftStatus } from "@/features/portfolio/models/portfolio";
import {
  formatCashFlowSignedAmount,
  getCashFlowDisplayName,
  getCashFlowScheduleSummary,
  getCashFlowTargetIssueLabel,
} from "@/features/portfolio/utils/cash-flow-display";
import { getInstrumentDisplayName } from "@/features/portfolio/utils/instrument-labels";
import type { CashFlowRule } from "@/features/projection-engine/models/cash-flow";
import type { ProjectionInstrument } from "@/features/projection-engine/models/instrument";
import { useFormatters, useT } from "@/i18n/hooks";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Icon } from "@/ui/icon";
import { Text } from "@/ui/text";
import { cn } from "@/utils/styles";
import { ArrowDownRight, ArrowUpRight, Pencil } from "lucide-react-native";
import type { FC } from "react";
import { View } from "react-native";

const getTargetIssueBadgeVariant = (
  issue: CashFlowTargetIssueKind,
): "negative" | "warning" =>
  issue === "missing_target" ? "negative" : "warning";

interface CashFlowRowDetailsProps {
  readonly isContribution: boolean;
  readonly displayName: string;
  readonly scheduleSummary: string;
  readonly targetName: string | undefined;
  readonly targetIssue: CashFlowTargetIssueKind | null;
  readonly targetIssueLabel: string | undefined;
}

const CashFlowRowDetails: FC<CashFlowRowDetailsProps> = ({
  isContribution,
  displayName,
  scheduleSummary,
  targetName,
  targetIssue,
  targetIssueLabel,
}) => (
  <View className="min-w-0 flex-1">
    <View className="flex-row flex-wrap items-center gap-1.5">
      <Icon
        as={isContribution ? ArrowUpRight : ArrowDownRight}
        size={15}
        className={isContribution ? "text-positive" : "text-negative"}
      />
      <Text className="text-sm font-semibold text-foreground">
        {displayName}
      </Text>
      {targetIssue !== null && targetIssueLabel !== undefined && (
        <Badge variant={getTargetIssueBadgeVariant(targetIssue)}>
          <Text className="text-[10px] font-semibold">{targetIssueLabel}</Text>
        </Badge>
      )}
    </View>

    <View className="mt-1 flex-row flex-wrap items-center gap-x-1.5 gap-y-0.5">
      <Text className="text-xs text-muted-foreground tabular-nums">
        {scheduleSummary}
      </Text>
      {targetName !== undefined && (
        <>
          <Text className="text-xs text-subtle-foreground">·</Text>
          <Text className="text-xs text-foreground-secondary">
            {targetName}
          </Text>
        </>
      )}
    </View>
  </View>
);

interface CashFlowRowActionsProps {
  readonly isContribution: boolean;
  readonly formattedAmount: string;
  readonly displayName: string;
  readonly editLabel: string;
  readonly onEdit: () => void;
}

const CashFlowRowActions: FC<CashFlowRowActionsProps> = ({
  isContribution,
  formattedAmount,
  displayName,
  editLabel,
  onEdit,
}) => (
  <View className="shrink-0 items-end gap-1.5">
    <Text
      className={cn(
        "text-sm font-bold tabular-nums",
        isContribution ? "text-positive" : "text-negative",
      )}
    >
      {formattedAmount}
    </Text>
    <Button
      variant="secondary"
      size="sm"
      className="min-h-11 rounded-lg border border-border px-3 sm:h-7 sm:min-h-0 sm:px-2.5"
      onPress={onEdit}
      accessibilityLabel={`${editLabel} ${displayName}`}
    >
      <Icon as={Pencil} size={11} className="text-foreground-secondary" />
      <Text className="text-xs font-semibold text-foreground-secondary sm:text-[11px]">
        {editLabel}
      </Text>
    </Button>
  </View>
);

interface CashFlowRowProps {
  readonly rule: CashFlowRule;
  readonly targetInstrument: ProjectionInstrument | undefined;
  readonly targetIssue: CashFlowTargetIssueKind | null;
  readonly draftStatus?: CashFlowDraftStatus;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onEdit: (rule: CashFlowRule) => void;
}

export const CashFlowRow: FC<CashFlowRowProps> = ({
  rule,
  targetInstrument,
  targetIssue,
  draftStatus,
  isFirst,
  isLast,
  onEdit,
}) => {
  const t = useT();
  const formatters = useFormatters();

  const isContribution = rule.direction === "contribution";
  const displayName = getCashFlowDisplayName(rule, t);
  const scheduleSummary = getCashFlowScheduleSummary(
    rule.schedule,
    t,
    formatters.formatCalendarDate,
  );
  const targetName =
    targetInstrument !== undefined
      ? getInstrumentDisplayName(targetInstrument, t)
      : undefined;
  const targetIssueLabel =
    targetIssue !== null
      ? getCashFlowTargetIssueLabel(targetIssue, t)
      : undefined;
  const formattedAmount = formatCashFlowSignedAmount(
    rule,
    targetInstrument,
    formatters,
  );
  // keep target warnings visually dominant ahead of draft highlight state
  const isDraftHighlighted = draftStatus !== undefined && targetIssue === null;

  return (
    <View
      className={cn(
        "flex-row items-start justify-between gap-3 py-3.5",
        isFirst && "pt-2",
        isLast && "pb-1",
        !isLast && !isDraftHighlighted && "border-b border-border/60",
        isDraftHighlighted &&
          "-mx-3 my-1 rounded-xl border border-warning/35 bg-warning-muted/20 px-3",
      )}
    >
      <CashFlowRowDetails
        isContribution={isContribution}
        displayName={displayName}
        scheduleSummary={scheduleSummary}
        targetName={targetName}
        targetIssue={targetIssue}
        targetIssueLabel={targetIssueLabel}
      />
      <CashFlowRowActions
        isContribution={isContribution}
        formattedAmount={formattedAmount}
        displayName={displayName}
        editLabel={t("cashFlows.row.editAction")}
        onEdit={() => onEdit(rule)}
      />
    </View>
  );
};
