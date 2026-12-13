import {
  compareIds,
  type HasId,
  indexById,
  indexByIdSorted,
  sortById,
} from "@/utils/collection";

interface TestItem extends HasId {
  readonly label: string;
}

describe("compareIds", () => {
  it("orders ids using ascii code-unit comparison", () => {
    expect(compareIds("a", "b")).toBe(-1);
    expect(compareIds("b", "a")).toBe(1);
    expect(compareIds("same", "same")).toBe(0);
    expect(compareIds("B", "a")).toBe(-1);
    expect(compareIds("item-10", "item-2")).toBe(-1);
  });
});

describe("sortById", () => {
  it("returns a new sorted array without mutating the input", () => {
    const items: readonly TestItem[] = [
      { id: "c", label: "third" },
      { id: "a", label: "first" },
      { id: "b", label: "second" },
    ];
    const snapshot = [...items];

    const sorted = sortById(items);

    expect(sorted.map((item) => item.id)).toEqual(["a", "b", "c"]);
    expect(sorted).not.toBe(items);
    expect(items).toEqual(snapshot);
  });

  it("handles empty arrays", () => {
    expect(sortById([])).toEqual([]);
  });
});

describe("indexById", () => {
  it("indexes items by id and preserves last entry on duplicate ids", () => {
    const first: TestItem = { id: "x", label: "first" };
    const second: TestItem = { id: "y", label: "second" };
    const duplicate: TestItem = { id: "x", label: "updated" };

    const byId = indexById([first, second, duplicate]);

    expect(byId.size).toBe(2);
    expect(byId.get("x")).toBe(duplicate);
    expect(byId.get("y")).toBe(second);
    expect(byId.get("missing")).toBeUndefined();
  });
});

describe("indexByIdSorted", () => {
  it("returns sorted items and a map whose iteration order matches sorted order", () => {
    const itemC: TestItem = { id: "c", label: "C" };
    const itemA: TestItem = { id: "a", label: "A" };
    const itemB: TestItem = { id: "b", label: "B" };

    const { sorted, byId } = indexByIdSorted([itemC, itemA, itemB]);

    expect(sorted).toEqual([itemA, itemB, itemC]);
    expect(Array.from(byId.keys())).toEqual(["a", "b", "c"]);
    expect(Array.from(byId.values())).toEqual([itemA, itemB, itemC]);
    expect(byId.get("b")).toBe(itemB);
  });
});
