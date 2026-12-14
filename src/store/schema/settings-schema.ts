import {
  CURRENCY_CODES,
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from "@/i18n/locales";
import type { Locale } from "@/i18n/types";
import type { CurrencyCode, FxRateTable } from "@/models/currency";
import type { PayloadValidationOutcome } from "@/store/schema/migrations";
import {
  isValidFxRate,
  resetFxRates,
  validateFxRateTable,
} from "@/utils/fx-rates";
import { isPlainObject } from "@/utils/guards";
import { z } from "zod";

export const SETTINGS_SCHEMA_VERSION = 1 as const;

export interface PersistedSettingsData {
  readonly locale: Locale;
  readonly displayCurrency: CurrencyCode;
  readonly fxRates: FxRateTable;
}

export interface PersistedSettingsEnvelope extends PersistedSettingsData {
  readonly schemaVersion: typeof SETTINGS_SCHEMA_VERSION;
}

export const localeSchema = z.enum(
  SUPPORTED_LOCALES,
) satisfies z.ZodType<Locale>;

export const currencyCodeSchema = z.enum(
  CURRENCY_CODES,
) satisfies z.ZodType<CurrencyCode>;

export const fxRateTableSchema = z
  .object({
    baseCurrency: currencyCodeSchema,
    rates: z.record(currencyCodeSchema, z.number().finite().positive()),
  })
  .superRefine((table, ctx) => {
    try {
      validateFxRateTable(table);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Invalid FX rate table.";
      ctx.addIssue({
        code: "custom",
        message,
      });
    }
  }) satisfies z.ZodType<FxRateTable>;

export const persistedSettingsDataSchema = z.object({
  locale: localeSchema,
  displayCurrency: currencyCodeSchema,
  fxRates: fxRateTableSchema,
}) satisfies z.ZodType<PersistedSettingsData>;

export const persistedSettingsEnvelopeSchema =
  persistedSettingsDataSchema.extend({
    schemaVersion: z.literal(SETTINGS_SCHEMA_VERSION),
  }) satisfies z.ZodType<PersistedSettingsEnvelope>;

interface ResolvedFxRates {
  readonly valid: boolean;
  readonly fxRates: FxRateTable;
}

// merge valid saved rates onto default fx table while ignoring removed currency keys
const resolvePersistedFxRates = (rawFxRates: unknown): ResolvedFxRates => {
  if (!isPlainObject(rawFxRates)) {
    return { valid: false, fxRates: resetFxRates() };
  }
  if (rawFxRates.baseCurrency !== DEFAULT_FX_RATES.baseCurrency) {
    return { valid: false, fxRates: resetFxRates() };
  }
  if (!isPlainObject(rawFxRates.rates)) {
    return { valid: false, fxRates: resetFxRates() };
  }

  const rawRates = rawFxRates.rates;
  if (rawRates[DEFAULT_FX_RATES.baseCurrency] !== 1) {
    return { valid: false, fxRates: resetFxRates() };
  }

  const mergedRates: Record<CurrencyCode, number> = {
    ...DEFAULT_FX_RATES.rates,
  };

  for (const code of CURRENCY_CODES) {
    if (!Object.hasOwn(rawRates, code)) continue;
    const rate = rawRates[code];
    if (!isValidFxRate(rate)) {
      return { valid: false, fxRates: resetFxRates() };
    }
    mergedRates[code] = rate;
  }

  const candidate: FxRateTable = Object.freeze({
    baseCurrency: DEFAULT_FX_RATES.baseCurrency,
    rates: Object.freeze(mergedRates),
  });

  return { valid: true, fxRates: candidate };
};

export type SettingsPartialRecoveryReason = "fx_rates_invalid";

export type SettingsParseResult = PayloadValidationOutcome<
  PersistedSettingsEnvelope,
  SettingsPartialRecoveryReason
>;

// parse settings envelope across all 4 recovery tiers without throwing
export const parseSettingsEnvelope = (raw: unknown): SettingsParseResult => {
  if (!isPlainObject(raw) || raw.schemaVersion !== SETTINGS_SCHEMA_VERSION) {
    return { kind: "invalid" };
  }

  const parsedLocale = localeSchema.safeParse(raw.locale);
  const locale = parsedLocale.success ? parsedLocale.data : DEFAULT_LOCALE;

  const parsedCurrency = currencyCodeSchema.safeParse(raw.displayCurrency);
  const displayCurrency = parsedCurrency.success
    ? parsedCurrency.data
    : DEFAULT_DISPLAY_CURRENCY;

  const fxResolution = resolvePersistedFxRates(raw.fxRates);
  const data: PersistedSettingsEnvelope = {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    locale,
    displayCurrency,
    fxRates: fxResolution.fxRates,
  };

  if (!fxResolution.valid) {
    return { kind: "partial_recovery", reason: "fx_rates_invalid", data };
  }

  return { kind: "ok", data };
};
