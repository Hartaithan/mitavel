import {
  createSelectOptions,
  createStaticSelectOptions,
} from "@/features/form/utils/select-options";
import type { StaticTranslationKey } from "@/i18n/models/translation";

type SampleOptionValue = "first" | "second" | "third";

const SAMPLE_KEY_MAP: Readonly<
  Record<SampleOptionValue, StaticTranslationKey>
> = {
  first: "common.save",
  second: "common.cancel",
  third: "common.delete",
};

describe("createSelectOptions", () => {
  it("stamps kind label on items and looks up options by value", () => {
    const items = [
      { value: "rub", label: "RUB" },
      { value: "usd", label: "USD" },
    ] as const;

    const collection = createSelectOptions(items);

    expect(collection.items).toEqual([
      { kind: "label", value: "rub", label: "RUB" },
      { kind: "label", value: "usd", label: "USD" },
    ]);
    expect(collection.getSelected("rub")).toEqual({
      kind: "label",
      value: "rub",
      label: "RUB",
    });
    expect(collection.getSelected("usd")).toEqual({
      kind: "label",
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
  it("preserves keyMap order, stamps kind key, and looks up static options by value", () => {
    const collection = createStaticSelectOptions(SAMPLE_KEY_MAP);

    expect(collection.items).toEqual([
      { kind: "key", value: "first", labelKey: "common.save" },
      { kind: "key", value: "second", labelKey: "common.cancel" },
      { kind: "key", value: "third", labelKey: "common.delete" },
    ]);
    expect(collection.getSelected("second")).toEqual({
      kind: "key",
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
      { kind: "key", value: "third", labelKey: "common.delete" },
      { kind: "key", value: "first", labelKey: "common.save" },
    ]);
    expect(subset.getSelected("first")).toEqual({
      kind: "key",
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
