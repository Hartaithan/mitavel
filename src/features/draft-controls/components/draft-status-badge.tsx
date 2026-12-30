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

interface DraftStatusBadgeProps {
  readonly status: DraftItemStatus;
  readonly className?: string;
}

export const DraftStatusBadge: FC<DraftStatusBadgeProps> = ({
  status,
  className,
}) => {
  if (status === "unchanged") return null;
  return <ActiveDraftStatusBadge status={status} className={className} />;
};
