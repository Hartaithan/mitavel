import type { SettingsPartialRecoveryReason } from "@/store/models/settings";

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
