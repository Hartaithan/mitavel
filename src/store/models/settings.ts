import type { Locale } from "@/i18n/models/locale";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import type { PayloadValidationOutcome } from "@/store/models/migrations";
import type { PersistenceStatusSlice } from "@/store/models/persistence";
import type { SyncKeyValueStorage } from "@/store/models/storage";
import type { SETTINGS_SCHEMA_VERSION } from "@/store/schema/settings-schema";

export interface PersistedSettingsData {
  readonly locale: Locale;
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
}

export interface PersistedSettingsEnvelope extends PersistedSettingsData {
  readonly schemaVersion: typeof SETTINGS_SCHEMA_VERSION;
}

export type SettingsPartialRecoveryReason = "fx_rates_invalid";

export type SettingsParseResult = PayloadValidationOutcome<
  PersistedSettingsEnvelope,
  SettingsPartialRecoveryReason
>;

export interface SettingsStoreOptions {
  readonly storage?: SyncKeyValueStorage;
}

export interface SettingsState extends PersistenceStatusSlice {
  readonly locale: Locale;
  readonly fxRates: FxRateTable;
  readonly displayCurrency: CurrencyCode;
  readonly fxRevision: number;
  readonly setLocale: (locale: Locale) => void;
  readonly setDisplayCurrency: (currency: CurrencyCode) => void;
  readonly setFxRate: (
    from: CurrencyCode,
    to: CurrencyCode,
    rate: number,
  ) => void;
  readonly resetFxRates: () => void;
}
