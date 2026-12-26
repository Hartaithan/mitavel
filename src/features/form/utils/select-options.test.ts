import {
  buildOptionsFromKeyMap,
  createSelectOptions,
  createStaticSelectOptions,
} from "@/features/form/utils/select-options";
import type { StaticTranslationKey } from "@/i18n/models/translation";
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

  it("throws RangeError on duplicate option values", () => {
    expect(() =>
      createSelectOptions([
        { value: "usd", label: "USD" },
        { value: "usd", label: "US Dollar" },
      ]),
    ).toThrow(RangeError);
  });
});

describe("createStaticSelectOptions", () => {
  it("preserves keyMap order and looks up static options by value", () => {
    const collection = createStaticSelectOptions(SAMPLE_KEY_MAP);

    expect(collection.items).toEqual([
      { value: "first", labelKey: "common.save" },
      { value: "second", labelKey: "common.cancel" },
      { value: "third", labelKey: "common.delete" },
    ]);
    expect(collection.getSelected("second")).toEqual({
      value: "second",
      labelKey: "common.cancel",
    });
    expect(collection.getSelected("unknown")).toBeUndefined();
  });

  it("respects optional values subset and custom ordering", () => {
    const subset = createStaticSelectOptions(SAMPLE_KEY_MAP, [
      "third",
      "first",
    ]);

    expect(subset.items).toEqual([
      { value: "third", labelKey: "common.delete" },
      { value: "first", labelKey: "common.save" },
    ]);
    expect(subset.getSelected("first")).toEqual({
      value: "first",
      labelKey: "common.save",
    });
    expect(subset.getSelected("second")).toBeUndefined();
  });

  it("handles an empty values array", () => {
    const empty = createStaticSelectOptions(SAMPLE_KEY_MAP, []);

    expect(empty.items).toEqual([]);
    expect(empty.getSelected("first")).toBeUndefined();
  });

  it("throws RangeError on duplicate values", () => {
    expect(() =>
      createStaticSelectOptions(SAMPLE_KEY_MAP, ["first", "second", "first"]),
    ).toThrow(RangeError);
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
