import type { StaticTranslationKey } from "@/features/form/models/select";
import {
  buildOptionsFromKeyMap,
  createSelectOptions,
} from "@/features/form/utils/select-options";
import { createTranslator } from "@/i18n/translator";

type SampleOptionValue = "first" | "second" | "third";

const SAMPLE_KEY_MAP: Readonly<
  Record<SampleOptionValue, StaticTranslationKey>
> = {
  first: "common.save",
  second: "common.cancel",
  third: "common.delete",
};

describe("createSelectOptions", () => {
  it("preserves items and looks up options by value", () => {
    const items = [
      { value: "rub", label: "RUB" },
      { value: "usd", label: "USD" },
    ] as const;

    const collection = createSelectOptions(items);

    expect(collection.items).toBe(items);
    expect(collection.getSelected("rub")).toEqual({
      value: "rub",
      label: "RUB",
    });
    expect(collection.getSelected("usd")).toEqual({
      value: "usd",
      label: "USD",
    });
    expect(collection.getSelected("eur")).toBeUndefined();
  });

  it("handles an empty list", () => {
    const collection = createSelectOptions([]);

    expect(collection.items).toEqual([]);
    expect(collection.getSelected("anything")).toBeUndefined();
  });
});

describe("buildOptionsFromKeyMap", () => {
  it("translates all keys in en and ru locales", () => {
    const enT = createTranslator("en");
    const ruT = createTranslator("ru");

    const enOptions = buildOptionsFromKeyMap(SAMPLE_KEY_MAP, enT);
    const ruOptions = buildOptionsFromKeyMap(SAMPLE_KEY_MAP, ruT);

    expect(enOptions.items).toEqual([
      { value: "first", label: enT("common.save") },
      { value: "second", label: enT("common.cancel") },
      { value: "third", label: enT("common.delete") },
    ]);
    expect(ruOptions.items).toEqual([
      { value: "first", label: ruT("common.save") },
      { value: "second", label: ruT("common.cancel") },
      { value: "third", label: ruT("common.delete") },
    ]);
    expect(enOptions.getSelected("second")).toEqual({
      value: "second",
      label: enT("common.cancel"),
    });
  });

  it("respects optional values subset and ordering", () => {
    const enT = createTranslator("en");

    const subset = buildOptionsFromKeyMap(SAMPLE_KEY_MAP, enT, [
      "third",
      "first",
    ]);

    expect(subset.items).toEqual([
      { value: "third", label: enT("common.delete") },
      { value: "first", label: enT("common.save") },
    ]);
    expect(subset.getSelected("second")).toBeUndefined();
  });
});
