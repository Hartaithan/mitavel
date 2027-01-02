import { eq } from "drizzle-orm";

import type { ReadModelDb } from "@/database/client";
import type { DraftMetaReadModel } from "@/database/models/repository";
import { rmDraftMeta } from "@/database/schema/tables";

export const queryDraftMeta = async (
  db: ReadModelDb,
): Promise<DraftMetaReadModel | null> => {
  const rows = await db
    .select({
      draftRevision: rmDraftMeta.draftRevision,
      simHash: rmDraftMeta.simHash,
      anchorDate: rmDraftMeta.anchorDate,
      horizonMonths: rmDraftMeta.horizonMonths,
      isDirty: rmDraftMeta.isDirty,
      updatedAt: rmDraftMeta.updatedAt,
    })
    .from(rmDraftMeta)
    .where(eq(rmDraftMeta.id, 1))
    .limit(1);

  const row = rows[0];
  if (row === undefined) return null;
  return {
    ...row,
    isDirty: Boolean(row.isDirty),
  };
};
