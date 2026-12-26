import type { StaticTranslationKey } from "@/i18n/models/translation";

export interface KeyedOptionItem {
  readonly value: string;
}

export interface OptionCollection<TItem extends KeyedOptionItem> {
  readonly items: readonly TItem[];
  readonly getSelected: (value: string) => TItem | undefined;
}

export interface SelectOptionInput<TValue extends string = string> {
  readonly value: TValue;
  readonly label: string;
}

export interface SelectOptionItem<TValue extends string = string> {
  readonly kind: "label";
  readonly value: TValue;
  readonly label: string;
}

export interface StaticSelectOptionItem<TValue extends string = string> {
  readonly kind: "key";
  readonly value: TValue;
  readonly labelKey: StaticTranslationKey;
}

export type SelectOptionCollection<TValue extends string = string> =
  OptionCollection<SelectOptionItem<TValue>>;

export type StaticSelectOptionCollection<TValue extends string = string> =
  OptionCollection<StaticSelectOptionItem<TValue>>;

export type FormSelectOptionItem<TValue extends string = string> =
  SelectOptionItem<TValue> | StaticSelectOptionItem<TValue>;

export type FormSelectOptionCollection<TValue extends string = string> =
  SelectOptionCollection<TValue> | StaticSelectOptionCollection<TValue>;
