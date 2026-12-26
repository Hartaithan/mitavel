import type {
  TranslationKey,
  TranslationParams,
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

export type FormMessageParams = Readonly<Record<string, string | number>>;

export type FormError = {
  [K in TranslationKey]: TranslationParams<K> extends undefined
    ? { readonly key: K; readonly params?: undefined }
    : { readonly key: K; readonly params: TranslationParams<K> };
}[TranslationKey];

export type FormErrorFormatter = (error: FormError) => string;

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
