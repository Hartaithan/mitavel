import type { en } from "@/i18n/locales/en";
import type { CurrencyCode } from "@/models/currency";

export type PluralCategory = Intl.LDMLPluralRule;

export interface PluralForms {
  readonly zero?: string;
  readonly one?: string;
  readonly two?: string;
  readonly few?: string;
  readonly many?: string;
  readonly other: string;
}

export type TranslationValue = string | PluralForms;

export type TranslationShape<T> = {
  readonly [K in keyof T]: T[K] extends PluralForms
    ? PluralForms
    : T[K] extends string
      ? string
      : TranslationShape<T[K]>;
};

export type TranslationDictionary = TranslationShape<typeof en> & {
  readonly currencies: Readonly<Record<CurrencyCode, string>>;
};

type ExtractTemplateParams<S extends string> =
  S extends `${string}{{${infer Param}}}${infer Rest}`
    ? Param | ExtractTemplateParams<Rest>
    : never;

type ExtractPluralParams<T extends PluralForms> = ExtractTemplateParams<
  T["other"]
>;

type FlattenKeys<T, Prefix extends string = ""> = {
  [K in keyof T & string]: T[K] extends PluralForms
    ? `${Prefix}${K}`
    : T[K] extends string
      ? `${Prefix}${K}`
      : FlattenKeys<T[K], `${Prefix}${K}.`>;
}[keyof T & string];

type LookupByPath<
  T,
  Path extends string,
> = Path extends `${infer Head}.${infer Tail}`
  ? Head extends keyof T
    ? LookupByPath<T[Head], Tail>
    : never
  : Path extends keyof T
    ? T[Path]
    : never;

export type TranslationKey = FlattenKeys<typeof en>;

export type TranslationParams<K extends TranslationKey> =
  LookupByPath<typeof en, K> extends infer Entry
    ? Entry extends PluralForms
      ? ExtractPluralParams<Entry> extends never
        ? { readonly count: number }
        : {
            readonly count: number;
          } & Record<
            Exclude<ExtractPluralParams<Entry>, "count">,
            string | number
          >
      : Entry extends string
        ? ExtractTemplateParams<Entry> extends never
          ? undefined
          : Record<ExtractTemplateParams<Entry>, string | number>
        : never
    : never;

export type StaticTranslationKey = {
  [K in TranslationKey]: TranslationParams<K> extends undefined ? K : never;
}[TranslationKey];

export interface Translator {
  (key: StaticTranslationKey): string;
  <K extends TranslationKey>(
    key: K,
    ...args: TranslationParams<K> extends undefined
      ? []
      : [params: TranslationParams<K>]
  ): string;
}

export type TranslationParamValue = string | number;

export type TranslationParamMap = Readonly<
  Record<string, TranslationParamValue>
>;

export type TranslationParamFormatter = (
  key: string,
  value: TranslationParamValue,
) => TranslationParamValue;

export type TranslationMessage = {
  [K in TranslationKey]: TranslationParams<K> extends undefined
    ? { readonly key: K; readonly params?: undefined }
    : { readonly key: K; readonly params: TranslationParams<K> };
}[TranslationKey];
