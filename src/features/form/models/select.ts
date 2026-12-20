import type { TranslationKey, TranslationParams } from "@/i18n/types";

export interface SelectOptionItem<TValue extends string = string> {
  readonly value: TValue;
  readonly label: string;
}

export interface SelectOptionCollection<TValue extends string = string> {
  readonly items: readonly SelectOptionItem<TValue>[];
  readonly getSelected: (value: string) => SelectOptionItem<TValue> | undefined;
}

export type StaticTranslationKey = {
  [K in TranslationKey]: TranslationParams<K> extends undefined ? K : never;
}[TranslationKey];
