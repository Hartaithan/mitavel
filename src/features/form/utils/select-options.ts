import type {
  SelectOptionCollection,
  SelectOptionItem,
  StaticTranslationKey,
} from "@/features/form/models/select";
import type { Translator } from "@/i18n/types";

export const createSelectOptions = <TValue extends string>(
  items: readonly SelectOptionItem<TValue>[],
): SelectOptionCollection<TValue> => {
  const byValue = new Map<string, SelectOptionItem<TValue>>();
  for (const item of items) {
    byValue.set(item.value, item);
  }
  return {
    items,
    getSelected: (value) => byValue.get(value),
  };
};

type StaticTranslator = (key: StaticTranslationKey) => string;

export const translateStaticKey = (
  t: Translator,
  key: StaticTranslationKey,
): string => (t as StaticTranslator)(key);

export const buildOptionsFromKeyMap = <TValue extends string>(
  keyMap: Readonly<Record<TValue, StaticTranslationKey>>,
  t: Translator,
  values?: readonly TValue[],
): SelectOptionCollection<TValue> => {
  const orderedValues: readonly TValue[] =
    values ?? (Object.keys(keyMap) as TValue[]);
  const items = orderedValues.map((value) => ({
    value,
    label: translateStaticKey(t, keyMap[value]),
  }));
  return createSelectOptions(items);
};
