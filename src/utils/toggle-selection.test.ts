import {
  createSingleSelectionHandler,
  guardSingleSelection,
} from "./toggle-selection";

describe("guardSingleSelection", () => {
  it("returns the new value when selecting a different non-empty value", () => {
    expect(guardSingleSelection("1Y", "3Y")).toBe("3Y");
    expect(guardSingleSelection("all", "deposits")).toBe("deposits");
    expect(guardSingleSelection(undefined, "1Y")).toBe("1Y");
  });

  it("returns undefined when re-tapping the already-active value", () => {
    expect(guardSingleSelection("1Y", "1Y")).toBeUndefined();
    expect(guardSingleSelection("official", "official")).toBeUndefined();
  });

  it("returns undefined when deselecting to undefined or empty string", () => {
    expect(guardSingleSelection("1Y", undefined)).toBeUndefined();
    expect(guardSingleSelection("1Y", "")).toBeUndefined();
    expect(guardSingleSelection(undefined, undefined)).toBeUndefined();
    expect(guardSingleSelection(undefined, "")).toBeUndefined();
  });
});

describe("createSingleSelectionHandler", () => {
  it("invokes onValueChange only for a new non-empty selection", () => {
    const onValueChange = jest.fn();
    const handler = createSingleSelectionHandler("1Y", onValueChange);

    handler("5Y");

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith("5Y");
  });

  it("ignores re-tapping active value and empty deselections", () => {
    const onValueChange = jest.fn();
    const handler = createSingleSelectionHandler("1Y", onValueChange);

    handler("1Y");
    handler(undefined);
    handler("");

    expect(onValueChange).not.toHaveBeenCalled();
  });

  it("handles omitted onValueChange safely", () => {
    const handler = createSingleSelectionHandler("1Y");

    expect(() => {
      handler("3Y");
      handler("1Y");
      handler(undefined);
    }).not.toThrow();
  });
});
