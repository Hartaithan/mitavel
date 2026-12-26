import type {
  SelectOptionCollection,
  SelectOptionItem,
  StaticSelectOptionCollection,
  StaticSelectOptionItem,
} from "@/features/form/models/select";
import type {
  StaticTranslationKey,
  Translator,
} from "@/i18n/models/translation";

interface KeyedOptionItem {
  readonly value: string;
}

interface KeyedOptionCollection<TItem extends KeyedOptionItem> {
  readonly items: readonly TItem[];
  readonly getSelected: (value: string) => TItem | undefined;
}

const createOptionCollection = <TItem extends KeyedOptionItem>(
  items: readonly TItem[],
): KeyedOptionCollection<TItem> => {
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
  items: readonly SelectOptionItem<TValue>[],
): SelectOptionCollection<TValue> => createOptionCollection(items);

// store translation keys instead of resolved labels so FormSelectField translates at render time
export const createStaticSelectOptions = <TValue extends string>(
  keyMap: Readonly<Record<TValue, StaticTranslationKey>>,
  values?: readonly TValue[],
): StaticSelectOptionCollection<TValue> => {
  // Object.keys widens to string[] even for a strongly typed Record
  const orderedValues: readonly TValue[] =
    values ?? (Object.keys(keyMap) as TValue[]);
  const items: readonly StaticSelectOptionItem<TValue>[] = orderedValues.map(
    (value) => ({
      value,
      labelKey: keyMap[value],
    }),
  );
  return createOptionCollection(items);
};

export const translateStaticKey = (
  t: Translator,
  key: StaticTranslationKey,
): string => t(key);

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
