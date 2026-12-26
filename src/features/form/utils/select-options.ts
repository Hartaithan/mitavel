import type {
  KeyedOptionItem,
  OptionCollection,
  SelectOptionCollection,
  SelectOptionInput,
  SelectOptionItem,
  StaticSelectOptionCollection,
  StaticSelectOptionItem,
} from "@/features/form/models/select";
import type { StaticTranslationKey } from "@/i18n/models/translation";

const createOptionCollection = <TItem extends KeyedOptionItem>(
  items: readonly TItem[],
): OptionCollection<TItem> => {
  const byValue = new Map<string, TItem>();
  for (const item of items) {
    // reject duplicate values so items, getSelected, and React keys stay aligned
    if (byValue.has(item.value)) {
      throw new RangeError(`Duplicate select option value: ${item.value}`);
    }
    byValue.set(item.value, item);
  }
  return {
    items,
    getSelected: (value) => byValue.get(value),
  };
};

export const createSelectOptions = <TValue extends string>(
  items: readonly SelectOptionInput<TValue>[],
): SelectOptionCollection<TValue> => {
  const labeled: readonly SelectOptionItem<TValue>[] = items.map((item) => ({
    kind: "label",
    value: item.value,
    label: item.label,
  }));
  return createOptionCollection(labeled);
};

// store translation keys instead of resolved labels so option controls translate at render time
export const createStaticSelectOptions = <TValue extends string>(
  keyMap: Readonly<Record<TValue, StaticTranslationKey>>,
  values?: readonly TValue[],
): StaticSelectOptionCollection<TValue> => {
  // Object.keys widens to string[] even for a strongly typed Record
  const orderedValues: readonly TValue[] =
    values ?? (Object.keys(keyMap) as TValue[]);
  const items: readonly StaticSelectOptionItem<TValue>[] = orderedValues.map(
    (value) => ({
      kind: "key",
      value,
      labelKey: keyMap[value],
    }),
  );
  return createOptionCollection(items);
};
