import type { StaticTranslationKey } from "@/i18n/models/translation";

export interface SelectOptionItem<TValue extends string = string> {
  readonly value: TValue;
  readonly label: string;
}

export interface SelectOptionCollection<TValue extends string = string> {
  readonly items: readonly SelectOptionItem<TValue>[];
  readonly getSelected: (value: string) => SelectOptionItem<TValue> | undefined;
}

export interface StaticSelectOptionItem<TValue extends string = string> {
  readonly value: TValue;
  readonly labelKey: StaticTranslationKey;
}

export interface StaticSelectOptionCollection<TValue extends string = string> {
  readonly items: readonly StaticSelectOptionItem<TValue>[];
  readonly getSelected: (
    value: string,
  ) => StaticSelectOptionItem<TValue> | undefined;
}

export type FormSelectOptionItem<TValue extends string = string> =
  SelectOptionItem<TValue> | StaticSelectOptionItem<TValue>;

export type FormSelectOptionCollection<TValue extends string = string> =
  SelectOptionCollection<TValue> | StaticSelectOptionCollection<TValue>;
