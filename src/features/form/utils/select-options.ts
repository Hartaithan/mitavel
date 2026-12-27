import type {
  KeyedSelectOption,
  LabeledSelectOption,
  SelectOption,
  SelectOptionCollection,
} from "@/features/form/models/select";
import type { I18n } from "@/i18n/models/i18n";
import type { StaticTranslationKey } from "@/i18n/models/translation";

const createOptionCollection = <TValue extends string>(
  items: readonly SelectOption<TValue>[],
): SelectOptionCollection<TValue> => {
  const byValue = new Map<string, SelectOption<TValue>>();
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

interface LabeledOptionInput<TValue extends string> {
  readonly value: TValue;
  readonly label: string;
}

export const createSelectOptions = <TValue extends string>(
  items: readonly LabeledOptionInput<TValue>[],
): SelectOptionCollection<TValue> => {
  const labeled: readonly LabeledSelectOption<TValue>[] = items.map((item) => ({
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
): SelectOptionCollection<TValue> => {
  // Object.keys widens to string[] even for a strongly typed Record
  const orderedValues: readonly TValue[] =
    values ?? (Object.keys(keyMap) as TValue[]);
  const items: readonly KeyedSelectOption<TValue>[] = orderedValues.map(
    (value) => ({
      kind: "key",
      value,
      labelKey: keyMap[value],
    }),
  );
  return createOptionCollection(items);
};

export const resolveSelectOptionLabel = <TValue extends string>(
  i18n: I18n,
  option: SelectOption<TValue>,
): string => (option.kind === "key" ? i18n.t(option.labelKey) : option.label);
