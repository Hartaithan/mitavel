import {
  DEFAULT_DISPLAY_CURRENCY,
  DEFAULT_FX_RATES,
} from "@/constants/currencies";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import type { MigrationRegistry } from "@/store/models/migrations";
import type { PortfolioSnapshot } from "@/store/models/portfolio";
import {
  createSchemaValidator,
  migratePortfolioPayload,
  migrateSettingsPayload,
  runVersionedMigration,
} from "@/store/schema/migrations";
import { z } from "zod";
import {
  CANONICAL_ANCHOR_DATE,
  CANONICAL_HORIZON_MONTHS,
  createCanonicalPortfolioInstruments,
} from "../../../tests/fixtures/canonical-portfolio";

interface TestV3Payload {
  readonly schemaVersion: 3;
  readonly label: string;
  readonly stepHistory: readonly string[];
}

const testV3Schema = z.object({
  schemaVersion: z.literal(3),
  label: z.string().min(1),
  stepHistory: z.array(z.string()),
}) satisfies z.ZodType<TestV3Payload>;

const validateTestV3 = createSchemaValidator(testV3Schema);

describe("runVersionedMigration", () => {
  it("returns ok when schemaVersion matches currentVersion and payload is valid", () => {
    const rawJson = JSON.stringify({
      schemaVersion: 3,
      label: "current",
      stepHistory: ["v3"],
    });

    const result = runVersionedMigration({
      rawJson,
      currentVersion: 3,
      migrations: {},
      validate: validateTestV3,
    });

    expect(result).toEqual({
      kind: "ok",
      data: {
        schemaVersion: 3,
        label: "current",
        stepHistory: ["v3"],
      },
    });
  });

  it("executes multi-step upgrades in strict ascending version order", () => {
    const executionOrder: number[] = [];
    const migrations: MigrationRegistry = {
      1: (payload) => {
        executionOrder.push(1);
        return {
          ...payload,
          schemaVersion: 2,
          stepHistory: ["v1->v2"],
        };
      },
      2: (payload) => {
        executionOrder.push(2);
        const prevHistory = Array.isArray(payload.stepHistory)
          ? payload.stepHistory
          : [];
        return {
          ...payload,
          schemaVersion: 3,
          label: String(payload.title ?? "untitled"),
          stepHistory: [...prevHistory, "v2->v3"],
        };
      },
    };

    const result = runVersionedMigration({
      rawJson: JSON.stringify({
        schemaVersion: 1,
        title: "migrated-portfolio",
      }),
      currentVersion: 3,
      migrations,
      validate: validateTestV3,
    });

    expect(executionOrder).toEqual([1, 2]);
    expect(result).toEqual({
      kind: "migrated",
      fromVersion: 1,
      toVersion: 3,
      data: {
        schemaVersion: 3,
        label: "migrated-portfolio",
        stepHistory: ["v1->v2", "v2->v3"],
      },
    });
  });

  it("returns missing_migration when an intermediate migration step is absent", () => {
    const migrations: MigrationRegistry = {
      1: (payload) => ({ ...payload, schemaVersion: 2 }),
    };

    const result = runVersionedMigration({
      rawJson: JSON.stringify({ schemaVersion: 1, label: "gap" }),
      currentVersion: 3,
      migrations,
      validate: validateTestV3,
    });

    expect(result).toEqual({
      kind: "fallback",
      reason: "missing_migration",
    });
  });

  it("returns corrupt_json on malformed JSON", () => {
    expect(
      runVersionedMigration({
        rawJson: "{not-valid-json",
        currentVersion: 3,
        migrations: {},
        validate: validateTestV3,
      }),
    ).toEqual({
      kind: "fallback",
      reason: "corrupt_json",
    });
  });

  it("returns schema_invalid on non-object JSON or invalid schemaVersion", () => {
    const badPayloads = [
      "null",
      "[]",
      '"text"',
      "42",
      "{}",
      JSON.stringify({ schemaVersion: 0 }),
      JSON.stringify({ schemaVersion: -1 }),
      JSON.stringify({ schemaVersion: 1.5 }),
      JSON.stringify({ schemaVersion: "1" }),
      JSON.stringify({ schemaVersion: 3, label: "", stepHistory: [] }),
    ];

    for (const rawJson of badPayloads) {
      expect(
        runVersionedMigration({
          rawJson,
          currentVersion: 3,
          migrations: {},
          validate: validateTestV3,
        }),
      ).toEqual({
        kind: "fallback",
        reason: "schema_invalid",
      });
    }
  });

  it("returns unsupported_version when schemaVersion exceeds currentVersion", () => {
    const result = runVersionedMigration({
      rawJson: JSON.stringify({
        schemaVersion: 4,
        label: "future",
        stepHistory: [],
      }),
      currentVersion: 3,
      migrations: {},
      validate: validateTestV3,
    });

    expect(result).toEqual({
      kind: "fallback",
      reason: "unsupported_version",
    });
  });

  it("returns schema_invalid when a migration step throws or returns a non-object", () => {
    const throwingStep: MigrationRegistry = {
      1: () => {
        throw new Error("boom");
      },
    };
    expect(
      runVersionedMigration({
        rawJson: JSON.stringify({ schemaVersion: 1 }),
        currentVersion: 3,
        migrations: throwingStep,
        validate: validateTestV3,
      }),
    ).toEqual({ kind: "fallback", reason: "schema_invalid" });

    const nonObjectStep: MigrationRegistry = {
      1: () => null as unknown as Readonly<Record<string, unknown>>,
    };
    expect(
      runVersionedMigration({
        rawJson: JSON.stringify({ schemaVersion: 1 }),
        currentVersion: 3,
        migrations: nonObjectStep,
        validate: validateTestV3,
      }),
    ).toEqual({ kind: "fallback", reason: "schema_invalid" });
  });
});

describe("migratePortfolioPayload", () => {
  it("validates a version 1 portfolio envelope and rejects corrupt or invalid payloads", () => {
    const snapshot: PortfolioSnapshot = {
      instruments: createCanonicalPortfolioInstruments(),
      cashFlowRules: [],
      calculationAnchorDate: CANONICAL_ANCHOR_DATE,
      horizonMonths: CANONICAL_HORIZON_MONTHS,
    };

    const envelope = {
      schemaVersion: 1,
      savedBaseline: snapshot,
      workingDraft: snapshot,
    };

    expect(migratePortfolioPayload(JSON.stringify(envelope))).toEqual({
      kind: "ok",
      data: envelope,
    });

    expect(migratePortfolioPayload("{corrupt")).toEqual({
      kind: "fallback",
      reason: "corrupt_json",
    });

    expect(
      migratePortfolioPayload(
        JSON.stringify({
          schemaVersion: 99,
          savedBaseline: snapshot,
          workingDraft: snapshot,
        }),
      ),
    ).toEqual({
      kind: "fallback",
      reason: "unsupported_version",
    });

    expect(
      migratePortfolioPayload(
        JSON.stringify({
          schemaVersion: 1,
          savedBaseline: { ...snapshot, horizonMonths: 999 },
          workingDraft: snapshot,
        }),
      ),
    ).toEqual({
      kind: "fallback",
      reason: "schema_invalid",
    });
  });
});

describe("migrateSettingsPayload", () => {
  it("handles valid, field-fallback, partial fx recovery, and corrupt payloads", () => {
    const valid = migrateSettingsPayload(
      JSON.stringify({
        schemaVersion: 1,
        locale: "ru",
        displayCurrency: "USD",
        fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: 93 } },
      }),
    );
    expect(valid).toEqual({
      kind: "ok",
      data: {
        schemaVersion: 1,
        locale: "ru",
        displayCurrency: "USD",
        fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: 93 } },
      },
    });

    const fieldFallback = migrateSettingsPayload(
      JSON.stringify({
        schemaVersion: 1,
        locale: "es",
        displayCurrency: "JPY",
        fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: 93 } },
      }),
    );
    expect(fieldFallback).toEqual({
      kind: "ok",
      data: {
        schemaVersion: 1,
        locale: DEFAULT_LOCALE,
        displayCurrency: DEFAULT_DISPLAY_CURRENCY,
        fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: 93 } },
      },
    });

    const fxPartialRecovery = migrateSettingsPayload(
      JSON.stringify({
        schemaVersion: 1,
        locale: "ru",
        displayCurrency: "USD",
        fxRates: { baseCurrency: "USD", rates: { USD: 1, RUB: -5 } },
      }),
    );
    expect(fxPartialRecovery).toEqual({
      kind: "partial_recovery",
      reason: "fx_rates_invalid",
      data: {
        schemaVersion: 1,
        locale: "ru",
        displayCurrency: "USD",
        fxRates: DEFAULT_FX_RATES,
      },
    });

    expect(migrateSettingsPayload("not-json")).toEqual({
      kind: "fallback",
      reason: "corrupt_json",
    });
    expect(
      migrateSettingsPayload(JSON.stringify({ schemaVersion: 2 })),
    ).toEqual({
      kind: "fallback",
      reason: "unsupported_version",
    });
  });
});
