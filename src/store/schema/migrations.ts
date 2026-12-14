import {
  PORTFOLIO_SCHEMA_VERSION,
  type PersistedPortfolioEnvelope,
  persistedPortfolioEnvelopeSchema,
} from "@/store/schema/portfolio-schema";
import {
  type PersistedSettingsEnvelope,
  SETTINGS_SCHEMA_VERSION,
  type SettingsPartialRecoveryReason,
  parseSettingsEnvelope,
} from "@/store/schema/settings-schema";
import { isPlainObject } from "@/utils/guards";
import type { z } from "zod";

export type MigrationFallbackReason =
  | "corrupt_json"
  | "schema_invalid"
  | "unsupported_version"
  | "missing_migration";

export type PersistenceFallbackReason =
  MigrationFallbackReason | SettingsPartialRecoveryReason;

export type MigrationStep = (
  payload: Readonly<Record<string, unknown>>,
) => Readonly<Record<string, unknown>>;

export type MigrationRegistry = Readonly<Record<number, MigrationStep>>;

export interface MigrationOkResult<T> {
  readonly kind: "ok";
  readonly data: T;
}

export interface MigrationMigratedResult<T> {
  readonly kind: "migrated";
  readonly fromVersion: number;
  readonly toVersion: number;
  readonly data: T;
}

export interface MigrationPartialRecoveryResult<T, R extends string = never> {
  readonly kind: "partial_recovery";
  readonly reason: R;
  readonly data: T;
  readonly fromVersion?: number;
  readonly toVersion?: number;
}

export interface MigrationFallbackResult {
  readonly kind: "fallback";
  readonly reason: MigrationFallbackReason;
}

export type MigrationResult<T, R extends string = never> =
  | MigrationOkResult<T>
  | MigrationMigratedResult<T>
  | MigrationPartialRecoveryResult<T, R>
  | MigrationFallbackResult;

export interface ValidationOkOutcome<T> {
  readonly kind: "ok";
  readonly data: T;
}

export interface ValidationPartialRecoveryOutcome<T, R extends string = never> {
  readonly kind: "partial_recovery";
  readonly reason: R;
  readonly data: T;
}

export interface ValidationInvalidOutcome {
  readonly kind: "invalid";
}

export type PayloadValidationOutcome<T, R extends string = never> =
  | ValidationOkOutcome<T>
  | ValidationPartialRecoveryOutcome<T, R>
  | ValidationInvalidOutcome;

export type ValidatePayloadFn<T, R extends string = never> = (
  payload: Readonly<Record<string, unknown>>,
) => PayloadValidationOutcome<T, R>;

export interface RunVersionedMigrationParams<T, R extends string = never> {
  readonly rawJson: string;
  readonly currentVersion: number;
  readonly migrations: MigrationRegistry;
  readonly validate: ValidatePayloadFn<T, R>;
}

interface ParsedEnvelopeOk {
  readonly kind: "ok";
  readonly payload: Readonly<Record<string, unknown>>;
  readonly schemaVersion: number;
}

type ParsedEnvelopeResult = ParsedEnvelopeOk | MigrationFallbackResult;

const parseRawEnvelope = (rawJson: string): ParsedEnvelopeResult => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { kind: "fallback", reason: "corrupt_json" };
  }

  if (!isPlainObject(parsed)) {
    return { kind: "fallback", reason: "schema_invalid" };
  }

  const version = parsed.schemaVersion;
  if (
    typeof version !== "number" ||
    !Number.isSafeInteger(version) ||
    version < 1
  ) {
    return { kind: "fallback", reason: "schema_invalid" };
  }

  return { kind: "ok", payload: parsed, schemaVersion: version };
};

interface StepExecutionOk {
  readonly kind: "ok";
  readonly payload: Readonly<Record<string, unknown>>;
}

type StepExecutionResult = StepExecutionOk | MigrationFallbackResult;

const applySequentialMigrations = (
  initialPayload: Readonly<Record<string, unknown>>,
  fromVersion: number,
  currentVersion: number,
  migrations: MigrationRegistry,
): StepExecutionResult => {
  let current = initialPayload;

  for (let version = fromVersion; version < currentVersion; version += 1) {
    const step = Object.hasOwn(migrations, version)
      ? migrations[version]
      : undefined;
    if (step === undefined) {
      return { kind: "fallback", reason: "missing_migration" };
    }

    let next: unknown;
    try {
      next = step(current);
    } catch {
      return { kind: "fallback", reason: "schema_invalid" };
    }

    if (!isPlainObject(next)) {
      return { kind: "fallback", reason: "schema_invalid" };
    }

    current = next;
  }

  return { kind: "ok", payload: current };
};

export const createSchemaValidator =
  <T>(schema: z.ZodType<T>): ValidatePayloadFn<T> =>
  (payload) => {
    const parsed = schema.safeParse(payload);
    if (!parsed.success) return { kind: "invalid" };
    return { kind: "ok", data: parsed.data };
  };

// parse raw json, migrate sequentially up to currentVersion, and validate final payload
export const runVersionedMigration = <T, R extends string = never>({
  rawJson,
  currentVersion,
  migrations,
  validate,
}: RunVersionedMigrationParams<T, R>): MigrationResult<T, R> => {
  const envelope = parseRawEnvelope(rawJson);
  if (envelope.kind === "fallback") return envelope;

  if (envelope.schemaVersion > currentVersion) {
    return { kind: "fallback", reason: "unsupported_version" };
  }

  const migrated = applySequentialMigrations(
    envelope.payload,
    envelope.schemaVersion,
    currentVersion,
    migrations,
  );
  if (migrated.kind === "fallback") return migrated;

  let outcome: PayloadValidationOutcome<T, R>;
  try {
    outcome = validate(migrated.payload);
  } catch {
    return { kind: "fallback", reason: "schema_invalid" };
  }

  if (outcome.kind === "invalid") {
    return { kind: "fallback", reason: "schema_invalid" };
  }

  const wasMigrated = envelope.schemaVersion < currentVersion;
  if (outcome.kind === "partial_recovery") {
    if (wasMigrated) {
      return {
        kind: "partial_recovery",
        reason: outcome.reason,
        data: outcome.data,
        fromVersion: envelope.schemaVersion,
        toVersion: currentVersion,
      };
    }

    return {
      kind: "partial_recovery",
      reason: outcome.reason,
      data: outcome.data,
    };
  }

  if (wasMigrated) {
    return {
      kind: "migrated",
      fromVersion: envelope.schemaVersion,
      toVersion: currentVersion,
      data: outcome.data,
    };
  }

  return { kind: "ok", data: outcome.data };
};

export const PORTFOLIO_MIGRATIONS: MigrationRegistry = {};

export const SETTINGS_MIGRATIONS: MigrationRegistry = {};

const validatePortfolioEnvelope = createSchemaValidator(
  persistedPortfolioEnvelopeSchema,
);

export const migratePortfolioPayload = (
  rawJson: string,
  migrations: MigrationRegistry = PORTFOLIO_MIGRATIONS,
): MigrationResult<PersistedPortfolioEnvelope> =>
  runVersionedMigration({
    rawJson,
    currentVersion: PORTFOLIO_SCHEMA_VERSION,
    migrations,
    validate: validatePortfolioEnvelope,
  });

export const migrateSettingsPayload = (
  rawJson: string,
  migrations: MigrationRegistry = SETTINGS_MIGRATIONS,
): MigrationResult<PersistedSettingsEnvelope, SettingsPartialRecoveryReason> =>
  runVersionedMigration({
    rawJson,
    currentVersion: SETTINGS_SCHEMA_VERSION,
    migrations,
    validate: parseSettingsEnvelope,
  });
