export interface HasId<TId extends string = string> {
  readonly id: TId;
}

export interface IndexedById<TId extends string, TItem extends HasId<TId>> {
  readonly sorted: readonly TItem[];
  readonly byId: ReadonlyMap<TId, TItem>;
}

// compare two ascii ids for deterministic lexical ordering
export const compareIds = (left: string, right: string): number => {
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
};

// return a new array of items sorted in lexical id order
export const sortById = <TId extends string, TItem extends HasId<TId>>(
  items: readonly TItem[],
): readonly TItem[] =>
  [...items].sort((left, right) => compareIds(left.id, right.id));

// build a lookup map from items keyed by id
export const indexById = <TId extends string, TItem extends HasId<TId>>(
  items: readonly TItem[],
): ReadonlyMap<TId, TItem> => {
  const byId = new Map<TId, TItem>();
  for (const item of items) {
    byId.set(item.id, item);
  }
  return byId;
};

// build sorted items array and lookup map with deterministic id order
export const indexByIdSorted = <TId extends string, TItem extends HasId<TId>>(
  items: readonly TItem[],
): IndexedById<TId, TItem> => {
  const sorted = sortById<TId, TItem>(items);
  const byId = indexById<TId, TItem>(sorted);
  return { sorted, byId };
};
