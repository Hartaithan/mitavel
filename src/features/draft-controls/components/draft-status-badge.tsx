import type { CashFlowRuleId } from "@/features/projection-engine/models/cash-flow";
import type { InstrumentId } from "@/features/projection-engine/models/instrument";
import { useDraftItemStatus } from "@/hooks/use-portfolio";
import { useT } from "@/i18n/hooks";
import type { StaticTranslationKey } from "@/i18n/models/translation";
import type { DraftItemStatus } from "@/store/models/portfolio";
import { Badge } from "@/ui/badge";
import { Text } from "@/ui/text";
import type { FC } from "react";

type ActiveDraftItemStatus = Exclude<DraftItemStatus, "unchanged">;

const DRAFT_BADGE_KEYS: Readonly<
  Record<ActiveDraftItemStatus, StaticTranslationKey>
> = {
  new: "draft.badges.new",
  edited: "draft.badges.edited",
};

interface ActiveDraftStatusBadgeProps {
  readonly status: ActiveDraftItemStatus;
  readonly className?: string;
}

const ActiveDraftStatusBadge: FC<ActiveDraftStatusBadgeProps> = ({
  status,
  className,
}) => {
  const t = useT();
  return (
    <Badge variant="warning" className={className}>
      <Text>{t(DRAFT_BADGE_KEYS[status])}</Text>
    </Badge>
  );
};

interface InstrumentDraftStatusBadgeProps {
  readonly kind: "instrument";
  readonly id: InstrumentId;
  readonly className?: string;
}

interface CashFlowDraftStatusBadgeProps {
  readonly kind: "cash_flow";
  readonly id: CashFlowRuleId;
  readonly className?: string;
}

type DraftStatusBadgeProps =
  InstrumentDraftStatusBadgeProps | CashFlowDraftStatusBadgeProps;

export const DraftStatusBadge: FC<DraftStatusBadgeProps> = ({
  kind,
  id,
  className,
}) => {
  const status = useDraftItemStatus(kind, id);
  if (status === "unchanged") return null;
  return <ActiveDraftStatusBadge status={status} className={className} />;
};
