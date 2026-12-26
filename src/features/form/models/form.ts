import type {
  TranslationMessage,
  TranslationParamMap,
} from "@/i18n/models/translation";

export interface NumberParseSuccess {
  readonly ok: true;
  readonly value: number;
}

export type NumberParseFailureReason = "empty" | "invalid";

export interface NumberParseFailure {
  readonly ok: false;
  readonly reason: NumberParseFailureReason;
}

export type NumberParseResult = NumberParseSuccess | NumberParseFailure;

export type FormMessageParams = TranslationParamMap;

export type FormError = TranslationMessage;

export interface FieldValidationSuccess<T> {
  readonly ok: true;
  readonly value: T;
}

export interface FieldValidationFailure {
  readonly ok: false;
  readonly error: FormError;
}

export type FieldValidationResult<T> =
  FieldValidationSuccess<T> | FieldValidationFailure;
