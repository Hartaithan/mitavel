import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import {
  SETTINGS_SCHEMA_VERSION,
  currencyCodeSchema,
  fxRateTableSchema,
  localeSchema,
  parseSettingsEnvelope,
  persistedSettingsDataSchema,
  persistedSettingsEnvelopeSchema,
} from "@/store/schema/settings-schema";

describe("settings Zod schemas", () => {
  it("validates supported locales, currency codes, fx rates, and envelopes", () => {
    expect(localeSchema.safeParse("en").success).toBe(true);
    expect(localeSchema.safeParse("ru").success).toBe(true);
    expect(localeSchema.safeParse("de").success).toBe(false);

    expect(currencyCodeSchema.safeParse("RUB").success).toBe(true);
    expect(currencyCodeSchema.safeParse("USD").success).toBe(true);
    expect(currencyCodeSchema.safeParse("EUR").success).toBe(false);

    expect(fxRateTableSchema.safeParse(DEFAULT_FX_RATES).success).toBe(true);
    expect(
      fxRateTableSchema.safeParse({
        baseCurrency: "USD",
        rates: { USD: 2, RUB: 90 },
      }).success,
    ).toBe(false);

    const validData = {
      locale: "ru" as const,
      displayCurrency: "USD" as const,
      fxRates: {
        baseCurrency: "USD" as const,
        rates: { USD: 1, RUB: 95 },
      },
    };
    expect(persistedSettingsDataSchema.safeParse(validData).success).toBe(true);
    expect(
      persistedSettingsEnvelopeSchema.safeParse({
        schemaVersion: SETTINGS_SCHEMA_VERSION,
        ...validData,
      }).success,
    ).toBe(true);
  });
});

describe("parseSettingsEnvelope 4-tier recovery", () => {
  it("Tier 1: accepts a valid settings envelope and ignores removed currency keys", () => {
    const result = parseSettingsEnvelope({
      schemaVersion: 1,
      locale: "ru",
      displayCurrency: "USD",
      fxRates: {
        baseCurrency: "USD",
        rates: {
          USD: 1,
          RUB: 95,
          EUR: 0.92,
        },
      },
    });

    expect(result).toEqual({
      kind: "ok",
      data: {
        schemaVersion: 1,
        locale: "ru",
        displayCurrency: "USD",
        fxRates: {
          baseCurrency: "USD",
          rates: {
            USD: 1,
            RUB: 95,
          },
        },
      },
    });
  });

  it("Tier 1: silently fills missing registered currencies from DEFAULT_FX_RATES", () => {
    const result = parseSettingsEnvelope({
      schemaVersion: 1,
      locale: "ru",
      displayCurrency: "RUB",
      fxRates: {
        baseCurrency: "USD",
        rates: {
          USD: 1,
        },
      },
    });

    expect(result).toEqual({
      kind: "ok",
      data: {
        schemaVersion: 1,
        locale: "ru",
        displayCurrency: "RUB",
        fxRates: {
          baseCurrency: "USD",
          rates: {
            USD: 1,
            RUB: DEFAULT_FX_RATES.rates.RUB,
          },
        },
      },
    });
  });

  it("Tier 2: falls back only invalid locale or displayCurrency while preserving valid fields", () => {
    const invalidLocale = parseSettingsEnvelope({
      schemaVersion: 1,
      locale: "fr",
      displayCurrency: "USD",
      fxRates: {
        baseCurrency: "USD",
        rates: { USD: 1, RUB: 92 },
      },
    });
    expect(invalidLocale).toEqual({
      kind: "ok",
      data: {
        schemaVersion: 1,
        locale: DEFAULT_LOCALE,
        displayCurrency: "USD",
        fxRates: {
          baseCurrency: "USD",
          rates: { USD: 1, RUB: 92 },
        },
      },
    });

    const invalidCurrency = parseSettingsEnvelope({
      schemaVersion: 1,
      locale: "ru",
      displayCurrency: "EUR",
      fxRates: {
        baseCurrency: "USD",
        rates: { USD: 1, RUB: 92 },
      },
    });
    expect(invalidCurrency).toEqual({
      kind: "ok",
      data: {
        schemaVersion: 1,
        locale: "ru",
        displayCurrency: DEFAULT_DISPLAY_CURRENCY,
        fxRates: {
          baseCurrency: "USD",
          rates: { USD: 1, RUB: 92 },
        },
      },
    });
  });

  it("Tier 3: resets invalid fxRates to defaults with fx_rates_invalid while preserving valid locale and displayCurrency", () => {
    const invalidCases = [
      undefined,
      "not-an-object",
      { baseCurrency: "EUR", rates: { USD: 1, RUB: 90 } },
      { baseCurrency: "RUB", rates: { USD: 1 / 90, RUB: 1 } },
      { baseCurrency: "USD", rates: { USD: 1.5, RUB: 90 } },
      { baseCurrency: "USD", rates: { USD: 1, RUB: 0 } },
      { baseCurrency: "USD", rates: { USD: 1, RUB: -90 } },
      { baseCurrency: "USD", rates: { USD: 1, RUB: Number.POSITIVE_INFINITY } },
      { baseCurrency: "USD", rates: null },
    ];

    for (const fxRates of invalidCases) {
      const result = parseSettingsEnvelope({
        schemaVersion: 1,
        locale: "ru",
        displayCurrency: "USD",
        fxRates,
      });

      expect(result).toEqual({
        kind: "partial_recovery",
        reason: "fx_rates_invalid",
        data: {
          schemaVersion: 1,
          locale: "ru",
          displayCurrency: "USD",
          fxRates: DEFAULT_FX_RATES,
        },
      });
    }
  });

  it("Tier 4: returns invalid for non-objects or mismatched schemaVersion", () => {
    expect(parseSettingsEnvelope(null)).toEqual({ kind: "invalid" });
    expect(parseSettingsEnvelope([])).toEqual({ kind: "invalid" });
    expect(parseSettingsEnvelope("raw")).toEqual({ kind: "invalid" });
    expect(parseSettingsEnvelope({})).toEqual({ kind: "invalid" });
    expect(
      parseSettingsEnvelope({
        schemaVersion: 2,
        locale: "ru",
        displayCurrency: "USD",
        fxRates: DEFAULT_FX_RATES,
      }),
    ).toEqual({ kind: "invalid" });
  });
});
