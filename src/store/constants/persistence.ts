import type { PersistenceRecoveryNone } from "@/store/models/persistence";

export const PORTFOLIO_STORAGE_KEY = "mitavel.portfolio";
export const SETTINGS_STORAGE_KEY = "mitavel.settings";
export const BACKUP_KEY_SUFFIX = ".backup";

export const DEFAULT_HORIZON_MONTHS = 18;

export const RECOVERY_STATUS_NONE: PersistenceRecoveryNone = Object.freeze({
  kind: "none",
});
