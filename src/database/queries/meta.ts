import { eq } from "drizzle-orm";

import { DEFAULT_DISPLAY_CURRENCY } from "@/constants/currencies";
import type { ReadModelDb } from "@/database/client";
import type { ReadModelMeta } from "@/database/models/repository";
import { fxMeta, rmMeta } from "@/database/schema/tables";
import type { CurrencyCode } from "@/models/currency";

export const queryReadModelMeta = async (
  db: ReadModelDb,
): Promise<ReadModelMeta | null> => {
  const rows = await db
    .select({
      engineVersion: rmMeta.engineVersion,
      simHash: rmMeta.simHash,
      maxComputedMonths: rmMeta.maxComputedMonths,
      anchorDate: rmMeta.anchorDate,
      updatedAt: rmMeta.updatedAt,
    })
    .from(rmMeta)
    .where(eq(rmMeta.id, 1));
  return rows[0] ?? null;
};

export const queryDisplayCurrency = async (
  db: ReadModelDb,
): Promise<CurrencyCode> => {
  const rows = await db
    .select({ displayCurrency: fxMeta.displayCurrency })
    .from(fxMeta)
    .where(eq(fxMeta.id, 1));
  return rows[0]?.displayCurrency ?? DEFAULT_DISPLAY_CURRENCY;
};
