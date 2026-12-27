import type { StaticTranslationKey } from "@/i18n/models/translation";

export interface LabeledSelectOption<TValue extends string = string> {
  readonly kind: "label";
  readonly value: TValue;
  readonly label: string;
}

export interface KeyedSelectOption<TValue extends string = string> {
  readonly kind: "key";
  readonly value: TValue;
  readonly labelKey: StaticTranslationKey;
}

export type SelectOption<TValue extends string = string> =
  LabeledSelectOption<TValue> | KeyedSelectOption<TValue>;

export interface SelectOptionCollection<TValue extends string = string> {
  readonly items: readonly SelectOption<TValue>[];
  readonly getSelected: (value: string) => SelectOption<TValue> | undefined;
}
